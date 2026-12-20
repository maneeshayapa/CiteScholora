# CiteScholora design system

The visual idea comes from the reader's desk: ink, paper, a highlighter and catalogue spines.

## Colour (tokens in `src/styles/index.css`)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| canvas | #f3f5fa | #12162d | App background |
| surface | #ffffff | #1a1f3b | Panels |
| ink | #171b3a | #eceefb | Text |
| accent | #3a43c9 | #949cff | Actions and links |
| marker | #f4d35e | #f4d35e | Current location, marked text, shared terms |
| rail | #1c2150 | #0c1022 | Navigation |

Collection shades (indigo, teal, rose, amber, sky) appear as a paper's "spine", always beside its name
in at least one place on the screen.

## Type

- **Lora**: headings, paper titles, abstracts, citations and reading text.
- **Source Sans 3**: interface text.

Both are bundled locally (SIL OFL), so the desktop and mobile apps work offline.

## Shape and spacing

4px spacing base. Controls have an 8px radius and 36 to 44px height; panels 14px. Shadows are reserved
for hover lift, sheets and the page canvas.

## Responsive behaviour

| Width | Navigation | Reader |
| --- | --- | --- |
| under 1024px | Bottom tabs and "More" sheet | One pane at a time |
| 1024 to 1279px | Icon rail | One pane at a time |
| 1280px and up | Full sidebar | Details, page and assistant side by side |

## Voice

Plain verbs and sentence case. Anything invented is labelled as sample data; anything not built says so.
