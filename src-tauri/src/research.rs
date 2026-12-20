use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    env,
    net::TcpStream,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{Mutex, OnceLock},
    time::Duration,
};
use tauri::State;

const OPENAI_URL: &str = "https://api.openai.com/v1/responses";
const REQUEST_CONFIG: &str = include_str!("../../server/openai-research.json");

#[derive(Default)]
pub struct LocalResearch(Mutex<Option<Child>>);

impl LocalResearch {
    pub fn stop(&self) {
        if let Ok(mut session) = self.0.lock() {
            if let Some(mut child) = session.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

#[tauri::command]
pub fn ensure_local_research(state: State<LocalResearch>) -> bool {
    if TcpStream::connect_timeout(
        &"127.0.0.1:4317".parse().unwrap(),
        Duration::from_millis(150),
    )
    .is_ok()
    {
        return true;
    }
    let Some(config) = local_config() else {
        return false;
    };
    let Some(root) = config.parent() else {
        return false;
    };
    if !root.join("server/research.mjs").is_file()
        || (!root.join(".cache/local-ai/lfm.gguf").is_file() && !research_configured())
    {
        return false;
    }
    let Ok(mut session) = state.0.lock() else {
        return false;
    };
    if let Some(child) = session.as_mut() {
        if matches!(child.try_wait(), Ok(None)) {
            return true;
        }
    }
    let mut command = Command::new("node");
    command
        .current_dir(root)
        .args(["--env-file-if-exists=.env.research", "server/research.mjs"])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    *session = command.spawn().ok();
    session.is_some()
}

fn local_config() -> Option<PathBuf> {
    let executable = env::current_exe().ok()?;
    let directory = executable.parent()?;
    let beside_app = directory.join(".env.research");
    if beside_app.is_file() {
        return Some(beside_app);
    }
    let target = directory.parent()?;
    if target.file_name()? == "target" && target.parent()?.file_name()? == "src-tauri" {
        return Some(target.parent()?.parent()?.join(".env.research"));
    }
    None
}

fn research_settings() -> (Option<String>, Option<String>) {
    let key_name = "OPENAI_API_KEY";
    let model_name = "CITESCHOLORA_OPENAI_MODEL";
    let mut key = env::var(key_name).ok();
    let mut model = env::var(model_name).ok();
    if let Some(path) = local_config() {
        if let Ok(entries) = dotenvy::from_path_iter(path) {
            for (name, value) in entries.flatten() {
                match name.as_str() {
                    "OPENAI_API_KEY" if key.is_none() => key = Some(value),
                    "CITESCHOLORA_OPENAI_MODEL" if model.is_none() => model = Some(value),
                    _ => {}
                }
            }
        }
    }
    let clean =
        |value: Option<String>| value.map(|v| v.trim().to_owned()).filter(|v| !v.is_empty());
    (clean(key), clean(model))
}

#[tauri::command]
pub fn research_configured() -> bool {
    research_settings().0.is_some()
}

#[derive(Deserialize, Serialize)]
pub struct Passage {
    id: String,
    text: String,
}

#[tauri::command]
pub async fn ask_research(question: String, passages: Vec<Passage>) -> Result<Value, String> {
    let (key, model) = research_settings();
    let key = key.ok_or("Add an OpenAI API key in .env.research to enable generated answers.")?;
    if question.trim().is_empty()
        || question.encode_utf16().count() > 2000
        || passages.is_empty()
        || passages.len() > 12
        || passages.iter().enumerate().any(|(index, passage)| {
            passage.id != format!("p{}", index + 1)
                || passage.text.trim().is_empty()
                || passage.text.encode_utf16().count() > 1800
        })
    {
        return Err("Invalid research question or passages.".into());
    }

    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    let client = CLIENT.get_or_init(reqwest::Client::new);
    let config: Value =
        serde_json::from_str(REQUEST_CONFIG).expect("valid bundled research configuration");
    let payload = json!({
        "model": model.map(Value::String).unwrap_or_else(|| config["model"].clone()),
        "store": false,
        "instructions": config["instructions"],
        "input": json!({ "question": question, "passages": passages }).to_string(),
        "max_output_tokens": 2200,
        "text": { "format": {
            "type": "json_schema", "name": "research_findings", "strict": true, "schema": config["answerSchema"]
        }}
    });
    let reply = client
        .post(OPENAI_URL)
        .bearer_auth(key)
        .timeout(Duration::from_secs(60))
        .json(&payload)
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "OpenAI took too long to respond."
            } else {
                "The app could not connect to OpenAI."
            }
        })?;
    let status = reply.status().as_u16();
    if !reply.status().is_success() {
        return Err(match status {
            401 | 403 => "OpenAI rejected the API key or project access.",
            404 => "OpenAI could not find the configured model. Check project model access.",
            429 => "OpenAI is rate limited or the API project is out of quota.",
            _ => "OpenAI could not complete the request.",
        }
        .into());
    }

    let result: Value = reply
        .json()
        .await
        .map_err(|_| "OpenAI returned an unreadable response.")?;
    if result["status"] != "completed" {
        return Err("OpenAI returned an incomplete answer. Try a narrower question.".into());
    }
    let mut answer = String::new();
    for item in result["output"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|item| item["type"] == "message")
    {
        for content in item["content"].as_array().into_iter().flatten() {
            match content["type"].as_str() {
                Some("output_text") => {
                    answer.push_str(content["text"].as_str().unwrap_or_default())
                }
                Some("refusal") => return Err("OpenAI declined to answer this question.".into()),
                _ => {}
            }
        }
    }
    serde_json::from_str(&answer).map_err(|_| "OpenAI returned an unreadable answer.".into())
}
