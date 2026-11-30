#!/usr/bin/env node
/**
 * One-shot helper: extract <main> from static HTML and emit JSX page shells.
 * Shared chrome (header/footer) is handled by React Layout components.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve('scripts/../')
const SRC_HTML = fs.existsSync('/tmp/tigerlabz-static-backup/index.html')
  ? '/tmp/tigerlabz-static-backup'
  : ROOT
const OUT = path.join(ROOT, 'src/pages')

const PAGES = [
  { file: 'index.html', out: 'Home.jsx', name: 'Home', bodyClass: 'page-home', title: 'Tigerlabz — Premium Research Products | Fast Australian Shipping', desc: 'Tigerlabz premium research products with manufacturer-supplied COA, 99% purity focus, and fast Australian dispatch from Sydney.', skip: '#categories', skipText: 'Skip to categories' },
  { file: 'shop.html', out: 'Shop.jsx', name: 'Shop', bodyClass: 'page-shop', title: 'Shop Research Peptides — Tigerlabz', desc: 'Browse Tigerlabz research peptides. Filter by category or research target.', skip: '#content', skipText: 'Skip to catalogue' },
  { file: 'about.html', out: 'About.jsx', name: 'About', bodyClass: 'page-content', title: 'About Us — Tigerlabz', desc: 'Tigerlabz provides premium research compounds with transparent quality standards and reliable Australian fulfilment from Sydney.' },
  { file: 'lab-standards.html', out: 'LabStandards.jsx', name: 'LabStandards', bodyClass: 'page-content', title: 'Lab Standards — Tigerlabz', desc: 'Tigerlabz laboratory standards, purity thresholds, and research-use quality controls.' },
  { file: 'coa-library.html', out: 'CoaLibrary.jsx', name: 'CoaLibrary', bodyClass: 'page-content', title: 'COA Library — Tigerlabz', desc: 'Manufacturer-supplied Certificates of Analysis for Tigerlabz research products.' },
  { file: 'faq.html', out: 'Faq.jsx', name: 'Faq', bodyClass: 'page-content', title: 'FAQ — Tigerlabz', desc: 'Frequently asked questions about Tigerlabz research products, shipping, and documentation.' },
  { file: 'shipping.html', out: 'Shipping.jsx', name: 'Shipping', bodyClass: 'page-content', title: 'Shipping — Tigerlabz', desc: 'Australian shipping information for Tigerlabz research compounds.' },
  { file: 'contact.html', out: 'Contact.jsx', name: 'Contact', bodyClass: 'page-content', title: 'Contact — Tigerlabz', desc: 'Contact the Tigerlabz team for research product and order enquiries.' },
  { file: 'build-a-stack.html', out: 'BuildAStack.jsx', name: 'BuildAStack', bodyClass: 'page-content', title: 'Build a Stack — Tigerlabz', desc: 'Explore Tigerlabz research stack ideas for laboratory applications.' },
  { file: 'privacy.html', out: 'Privacy.jsx', name: 'Privacy', bodyClass: 'page-content', title: 'Privacy Policy — Tigerlabz', desc: 'Tigerlabz privacy policy.' },
  { file: 'terms.html', out: 'Terms.jsx', name: 'Terms', bodyClass: 'page-content', title: 'Terms & Conditions — Tigerlabz', desc: 'Tigerlabz terms and conditions.' },
  { file: 'returns.html', out: 'Returns.jsx', name: 'Returns', bodyClass: 'page-content', title: 'Returns — Tigerlabz', desc: 'Tigerlabz returns policy for research products.' },
]

function htmlToJsx(html) {
  let s = html
  // Remove scripts inside main if any
  s = s.replace(/<script[\s\S]*?<\/script>/gi, '')
  // HTML comments → JSX comments
  s = s.replace(/<!--([\s\S]*?)-->/g, (_m, c) => `{/*${c.replace(/\*\//g, '* /')}*/}`)
  // class → className
  s = s.replace(/\sclass="/g, ' className="')
  s = s.replace(/\sclass='/g, " className='")
  // for → htmlFor (labels)
  s = s.replace(/\sfor="/g, ' htmlFor="')
  // checked/disabled/readonly without value
  s = s.replace(/\s(checked|disabled|readonly|required|selected|autoplay|muted|loop|controls|open)(?=[\s>])/gi, ' $1')
  // onclick/onsubmit inline
  s = s.replace(/\sonclick="return false"/gi, '')
  s = s.replace(/\sonsubmit="return false;?"/gi, ' onSubmit={(e) => e.preventDefault()}')
  // href rewrites
  s = s.replace(/href="index\.html"/g, 'href="/"')
  s = s.replace(/href="shop\.html"/g, 'href="/shop"')
  s = s.replace(/href="about\.html"/g, 'href="/about"')
  s = s.replace(/href="lab-standards\.html"/g, 'href="/lab-standards"')
  s = s.replace(/href="coa-library\.html"/g, 'href="/coa-library"')
  s = s.replace(/href="faq\.html"/g, 'href="/faq"')
  s = s.replace(/href="shipping\.html"/g, 'href="/shipping"')
  s = s.replace(/href="contact\.html"/g, 'href="/contact"')
  s = s.replace(/href="build-a-stack\.html"/g, 'href="/build-a-stack"')
  s = s.replace(/href="privacy\.html"/g, 'href="/privacy"')
  s = s.replace(/href="terms\.html"/g, 'href="/terms"')
  s = s.replace(/href="returns\.html"/g, 'href="/returns"')
  s = s.replace(/href="shop\.html#/g, 'href="/shop#')
  // asset paths already /assets via public
  s = s.replace(/src="assets\//g, 'src="/assets/')
  s = s.replace(/href="assets\//g, 'href="/assets/')
  // Self-close void tags that aren't already closed
  s = s.replace(/<(img|input|br|hr|meta|link|source|area|col|embed|track)([^>]*?)(?<!\/)>/gi, '<$1$2 />')
  // Fix double slash closes
  s = s.replace(/\s*\/>\s*\/>/g, ' />')
  // SVG path/circle/line often unclosed in HTML - leave; React needs them closed if empty
  s = s.replace(/<(path|circle|line|polyline|polygon|rect|ellipse|stop|use)([^>]*?)(?<!\/)>/gi, (m, tag, attrs) => {
    if (attrs.includes('</')) return m
    return `<${tag}${attrs} />`
  })
  // fetchpriority → fetchPriority
  s = s.replace(/\sfetchpriority=/gi, ' fetchPriority=')
  s = s.replace(/\sautocomplete=/gi, ' autoComplete=')
  s = s.replace(/\sstroke-width=/gi, ' strokeWidth=')
  s = s.replace(/\sstroke-linecap=/gi, ' strokeLinecap=')
  s = s.replace(/\sstroke-linejoin=/gi, ' strokeLinejoin=')
  s = s.replace(/\sclip-path=/gi, ' clipPath=')
  s = s.replace(/\sfill-rule=/gi, ' fillRule=')
  s = s.replace(/\sclip-rule=/gi, ' clipRule=')
  s = s.replace(/\sstroke-dasharray=/gi, ' strokeDasharray=')
  s = s.replace(/\sstroke-dashoffset=/gi, ' strokeDashoffset=')
  s = s.replace(/\sfont-size=/gi, ' fontSize=')
  s = s.replace(/\sfont-family=/gi, ' fontFamily=')
  s = s.replace(/\stext-anchor=/gi, ' textAnchor=')
  s = s.replace(/\sxmlns:xlink=/gi, ' xmlnsXlink=')
  s = s.replace(/\sxlink:href=/gi, ' xlinkHref=')
  s = s.replace(/\stabindex=/gi, ' tabIndex=')
  s = s.replace(/\scolspan=/gi, ' colSpan=')
  s = s.replace(/\srowspan=/gi, ' rowSpan=')
  // aria / data attributes are fine
  return s.trim()
}

function extractMain(html) {
  const m = html.match(/<main[\s\S]*?<\/main>/i)
  if (!m) throw new Error('No <main> found')
  return m[0]
}

fs.mkdirSync(OUT, { recursive: true })

for (const page of PAGES) {
  const raw = fs.readFileSync(path.join(SRC_HTML, page.file), 'utf8')
  let main = extractMain(raw)
  main = htmlToJsx(main)

  // Shop page needs client filter logic — leave main as-is; Shop.jsx will be patched after
  const skip = page.skip || '#content'
  const skipText = page.skipText || 'Skip to content'

  const content = `import { useEffect } from 'react'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

export default function ${page.name}() {
  useDocumentMeta({
    title: ${JSON.stringify(page.title)},
    description: ${JSON.stringify(page.desc)},
    bodyClass: ${JSON.stringify(page.bodyClass)},
  })

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <>
      <a href="${skip}" className="skip">${skipText}</a>
      ${main}
    </>
  )
}
`

  fs.writeFileSync(path.join(OUT, page.out), content)
  console.log('Wrote', page.out)
}

console.log('Done')
