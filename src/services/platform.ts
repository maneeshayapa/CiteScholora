/**
 * Everything that differs between browser, Tauri and Capacitor goes through here.
 */
export const platform = {
  async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  },
  saveTextFile(fileName: string, content: string) {
    platform.saveFile(fileName, new Blob([content], { type: 'text/plain;charset=utf-8' }))
  },
  saveFile(fileName: string, content: Blob) {
    const url = URL.createObjectURL(content)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  },
}
