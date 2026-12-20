import type { Author, PublicationType } from '../types/domain'
import type { Run } from './citationFormatter'

const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const bibliographyNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/bibliography'
const relationships = 'http://schemas.openxmlformats.org/package/2006/relationships'
const relationshipTypes = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

export interface WordSource {
  title: string
  authors: Author[]
  type: PublicationType
  venue: string
  year: number | null
  doi?: string
  volume?: string
  issue?: string
  pages?: string
}

const xml = (value: string | number) =>
  String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/gu, '')
    .replace(
      /[&<>"']/g,
      (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!,
    )

export function wordSources(sources: WordSource[]) {
  const element = (name: string, value?: string | number | null) =>
    value == null || value === '' ? '' : `<b:${name}>${xml(value)}</b:${name}>`
  const items = sources
    .map((source) => {
      const identity =
        source.doi?.toLowerCase() || JSON.stringify([source.title, source.authors, source.year])
      const hash = [...identity].reduce(
        (sum, character) => Math.imul(sum ^ character.codePointAt(0)!, 16777619),
        2166136261,
      )
      const type =
        source.type === 'conference'
          ? 'ConferenceProceedings'
          : source.type === 'journal'
            ? 'JournalArticle'
            : 'Misc'
      const authors = source.authors
        .map(
          ({ family, given }) => `<b:Person>${element('Last', family)}${element('First', given)}</b:Person>`,
        )
        .join('')
      return (
        '<b:Source>' +
        [
          element('Tag', `CS${(hash >>> 0).toString(36)}`),
          element('SourceType', type),
          authors && `<b:Author><b:Author><b:NameList>${authors}</b:NameList></b:Author></b:Author>`,
          element('Title', source.title),
          element(
            type === 'ConferenceProceedings'
              ? 'ConferenceName'
              : type === 'JournalArticle'
                ? 'JournalName'
                : 'PublicationTitle',
            source.venue,
          ),
          element('Year', source.year),
          element('Volume', source.volume),
          element('Issue', source.issue),
          element('Pages', source.pages),
          element('StandardNumber', source.doi),
          element('URL', source.doi ? `https://doi.org/${source.doi}` : undefined),
        ].join('') +
        '</b:Source>'
      )
    })
    .join('')
  return `${declaration}<b:Sources xmlns:b="${bibliographyNamespace}">${items}</b:Sources>`
}

export type WordParagraph = { text: string | Run[]; style?: 'Title' | 'Heading1' | 'Reference' }

export async function createWordDocument(paragraphs: WordParagraph[], sources: WordSource[] = []) {
  const { strToU8, zipSync } = await import('fflate')
  const body = paragraphs
    .map(({ text, style }) => {
      const runs = typeof text === 'string' ? [{ text }] : text
      return `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${runs
        .map(
          (run) =>
            `<w:r>${'italic' in run && run.italic ? '<w:rPr><w:i/></w:rPr>' : ''}${run.text
              .split('\n')
              .map((line) => `<w:t xml:space="preserve">${xml(line)}</w:t>`)
              .join('<w:br/>')}</w:r>`,
        )
        .join('')}</w:p>`
    })
    .join('')
  const files: Record<string, string> = {
    '[Content_Types].xml': `${declaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${sources.length ? '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>' : ''}</Types>`,
    '_rels/.rels': `${declaration}<Relationships xmlns="${relationships}"><Relationship Id="rId1" Type="${relationshipTypes}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `${declaration}<Relationships xmlns="${relationships}"><Relationship Id="rId1" Type="${relationshipTypes}/styles" Target="styles.xml"/>${sources.length ? `<Relationship Id="rId2" Type="${relationshipTypes}/customXml" Target="../customXml/item1.xml"/>` : ''}</Relationships>`,
    'word/document.xml': `${declaration}<w:document xmlns:w="${wordNamespace}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`,
    'word/styles.xml': `${declaration}<w:styles xmlns:w="${wordNamespace}">
      <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="160" w:line="360" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria"/><w:sz w:val="24"/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="Reference"><w:name w:val="Reference"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="480" w:hanging="480"/></w:pPr></w:style>
      </w:styles>`,
  }
  if (sources.length) {
    const customXmlNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/customXml'
    files['customXml/item1.xml'] = wordSources(sources)
    files['customXml/itemProps1.xml'] =
      `${declaration}<ds:datastoreItem ds:itemID="{${crypto.randomUUID().toUpperCase()}}" xmlns:ds="${customXmlNamespace}"><ds:schemaRefs><ds:schemaRef ds:uri="${bibliographyNamespace}"/></ds:schemaRefs></ds:datastoreItem>`
    files['customXml/_rels/item1.xml.rels'] =
      `${declaration}<Relationships xmlns="${relationships}"><Relationship Id="rId1" Type="${relationshipTypes}/customXmlProps" Target="itemProps1.xml"/></Relationships>`
  }
  const archive = zipSync(
    Object.fromEntries(Object.entries(files).map(([name, contents]) => [name, strToU8(contents)])),
  )
  return new Blob([new Uint8Array(archive)], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}
