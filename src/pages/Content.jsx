import { useEffect, useState } from 'react'
import { Alert, App, Button, Form, Input, Menu } from 'antd'
import { FileText, Save, RotateCcw } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'

// What each block of website content is for. Text may use {brand} {legal} {phone} {email}
// {freightKmUnit} {freightPct} {freightPerUnit} {returnDays}; the website fills them in from the store settings.
const INFO = {
  company: { label: 'Company details', text: 'Name, phone, WhatsApp, email, address, GSTIN and social links shown across the website and on invoices.' },
  faqs: { label: 'FAQs', text: 'List of { category, q, a, home }. category is orders, payment, delivery, returns or projects; home: true also shows it on the home page.' },
  policies: { label: 'Policies', text: 'List of { slug, title, sections: [{ heading, body }] }. Slugs used by the website: privacy, terms, return-refund, cancellation, shipping.' },
  testimonials: { label: 'Testimonials', text: 'List of { name, role, image, text, rating }.' },
  combos: { label: 'Combo offers', text: 'List of { title, text, items: [product SKUs], extra: extra % off }.' },
  popularSearches: { label: 'Popular searches', text: 'List of words shown under the search box.' },
  stats: { label: 'Stats', text: 'List of { value, label }, e.g. { "value": "25+", "label": "Years of experience" }.' },
  whyUs: { label: 'Why choose us', text: 'List of { icon, color, title, text }.' },
  gallery: { label: 'Project gallery', text: 'List of { img, title, place }.' },
  segments: { label: 'Segments', text: 'List of { icon, title, img, text } for homes, hotels, builders...' },
  spaces: { label: 'Spaces', text: 'List of { title, icon, img, text }.' },
  projectSteps: { label: 'Project steps', text: 'List of { icon, color, title, text }.' },
}

const COMPANY_FIELDS = [
  ['brand', 'Brand name'], ['legal', 'Company legal name'], ['phone', 'Phone (as shown)'], ['phoneRaw', 'Phone for calling (+918826377525)'],
  ['whatsapp', 'WhatsApp with country code (918826377525)'], ['email', 'Email'], ['gstin', 'GSTIN'], ['mapQuery', 'Google Maps search text'],
]

function CompanyForm({ value, onSave, saving }) {
  const [form] = Form.useForm()
  useEffect(() => form.setFieldsValue(value || {}), [value, form])
  return (
    <Form form={form} layout="vertical" requiredMark={false} onFinish={(v) => onSave({ ...v, socials: Object.fromEntries(Object.entries(v.socials || {}).filter(([, x]) => x)) })}>
      <div className="grid gap-x-3 sm:grid-cols-2">
        {COMPANY_FIELDS.map(([name, label]) => (
          <Form.Item key={name} name={name} label={label} rules={name === 'mapQuery' ? [] : [{ required: true, message: `Enter ${label.toLowerCase()}` }]}><Input /></Form.Item>
        ))}
      </div>
      <Form.Item name="address" label="Address" rules={[{ required: true }]}><Input.TextArea rows={2} /></Form.Item>
      <div className="grid gap-x-3 sm:grid-cols-2">
        {['instagram', 'facebook', 'linkedin', 'youtube'].map((s) => (
          <Form.Item key={s} name={['socials', s]} label={`${s[0].toUpperCase()}${s.slice(1)} link`}><Input placeholder="https://" /></Form.Item>
        ))}
      </div>
      <Button type="primary" htmlType="submit" icon={<Save size={15} />} loading={saving}>Save company details</Button>
    </Form>
  )
}

// Everything else is edited as JSON; the backend checks the shape and says which field is wrong
function JsonEditor({ value, onSave, saving }) {
  const pretty = JSON.stringify(value ?? [], null, 2)
  const [text, setText] = useState(pretty)
  const [err, setErr] = useState('')
  useEffect(() => {
    setText(pretty)
    setErr('')
  }, [pretty])
  return (
    <div>
      <Input.TextArea value={text} onChange={(e) => setText(e.target.value)} autoSize={{ minRows: 14, maxRows: 40 }} className="!font-mono !text-[13px]" spellCheck={false} />
      {err && <Alert type="error" showIcon title={err} className="!mt-3" />}
      <div className="mt-3 flex gap-2">
        <Button
          type="primary"
          icon={<Save size={15} />}
          loading={saving}
          onClick={() => {
            try {
              setErr('')
              onSave(JSON.parse(text))
            } catch (e) {
              setErr(`This is not valid JSON: ${e.message}`)
            }
          }}
        >
          Save
        </Button>
        <Button icon={<RotateCcw size={15} />} onClick={() => setText(pretty)}>Undo changes</Button>
      </div>
    </div>
  )
}

export default function Content() {
  const { message } = App.useApp()
  const { data, error, setData } = useLoad(() => api.content(), [], 'content')
  const [key, setKey] = useState('company')
  const [saving, setSaving] = useState(false)
  const keys = data?.keys || Object.keys(INFO)
  const content = data?.content || {}

  const save = async (value) => {
    setSaving(true)
    const res = await api.saveContent(key, value)
    setSaving(false)
    if (!res.ok) return message.error(res.message)
    setData((d) => ({ ...d, content: { ...d.content, [key]: res.value } }))
    message.success('Saved. The website shows it on the next visit.')
  }

  return (
    <Page
      title="Website Content"
      text="Company details, FAQs, policies, testimonials and home page sections"
      stats={
        <>
          <Stat icon={FileText} label="Content blocks" value={keys.length} />
          <Stat icon={FileText} label="Edited" value={keys.filter((k) => content[k] != null).length} tone="green" hint="Others use the website's built-in text" />
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <div className="card overflow-hidden lg:self-start">
          <Menu selectedKeys={[key]} onClick={(e) => setKey(e.key)} items={keys.map((k) => ({ key: k, label: INFO[k]?.label || k }))} className="!border-0" />
        </div>
        <section className="card p-5">
          <h2 className="card-title">{INFO[key]?.label || key}</h2>
          <p className="mb-4 mt-1 text-[12.5px]">{INFO[key]?.text}</p>
          {content[key] == null && <Alert type="info" showIcon className="!mb-4" title="Not edited yet: the website shows its built-in text for this block. Saving here replaces it." />}
          {key === 'company' ? <CompanyForm value={content.company} onSave={save} saving={saving} /> : <JsonEditor key={key} value={content[key]} onSave={save} saving={saving} />}
        </section>
      </div>
    </Page>
  )
}
