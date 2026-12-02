function formatInline(text) {
  if (typeof text !== 'string') return ''
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    return part
  })
}

function Block({ block }) {
  if (!block || typeof block !== 'object') return null
  if (block.type === 'paragraph') {
    return (
      <p className={block.tone === 'accent' ? 'rich-accent' : undefined}>
        {formatInline(block.text)}
      </p>
    )
  }
  if (block.type === 'list') {
    return (
      <ul>
        {block.items?.map((item) => (
          <li key={item}>{formatInline(item)}</li>
        ))}
      </ul>
    )
  }
  if (block.type === 'table') {
    return (
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              {block.columns?.map((col) => (
                <th key={col.label} className={col.kind === 'figure' ? 'is-figure' : undefined}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows?.map((row) => (
              <tr key={row.join('|')}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${cellIndex}-${cell}`}
                    className={block.columns?.[cellIndex]?.kind === 'figure' ? 'is-figure' : undefined}
                  >
                    {formatInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  return null
}

export default function RichContent({ blocks }) {
  if (!Array.isArray(blocks)) return null
  return blocks.map((block, index) => <Block key={index} block={block} />)
}