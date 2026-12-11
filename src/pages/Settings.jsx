import { useEffect, useState } from 'react'
import { Alert, App, Button, Form, Input, InputNumber, Select, Switch } from 'antd'
import { Eye, Package, Truck, Wallet, Save } from 'lucide-react'
import Page, { Stat } from '../components/Page'
import useLoad from '../useLoad'
import { api } from '../api'
import { inr } from '../utils'

export default function Settings() {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const { data, loading, error, setData } = useLoad(() => api.settings(), [], 'settings')
  const [saving, setSaving] = useState(false)
  const s = data?.settings

  useEffect(() => {
    if (s) form.setFieldsValue(s)
  }, [s, form])

  return (
    <Page
      title="Store Settings"
      text="Delivery charges, COD limit, GST, returns, blocked pincodes and the website top bar"
      actions={<Button type="primary" icon={<Save size={15} />} loading={saving} onClick={() => form.submit()} disabled={!s}>Save settings</Button>}
      stats={
        <>
          <Stat icon={Eye} label="Shown on website" value={data ? data.counts.shownOnWebsite.toLocaleString('en-IN') : '...'} hint={data && `${data.counts.allowed.toLocaleString('en-IN')} allowed`} />
          <Stat icon={Package} label="Product limit" value={s ? s.maxWebsiteProducts || 'No limit' : '...'} tone="dark" />
          <Stat icon={Truck} label="Free delivery above" value={s ? inr(s.freeAbove) : '...'} tone="green" />
          <Stat icon={Wallet} label="COD up to" value={s ? inr(s.codLimit) : '...'} tone="blue" />
        </>
      }
    >
      {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={loading}
        onFinish={async (v) => {
          setSaving(true)
          const res = await api.saveSettings({ ...v, announcement: v.announcement || '', unserviceablePincodes: v.unserviceablePincodes || [] })
          setSaving(false)
          if (!res.ok) return message.error(res.message)
          setData((d) => ({ ...d, settings: res.settings }))
          message.success('Settings saved. The website uses them right away.')
        }}
      >
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="card p-5">
            <h2 className="mb-4 card-title">Delivery and payment</h2>
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Form.Item name="freeAbove" label="Free delivery above (₹)" rules={[{ required: true }]}><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="deliveryCharge" label="Delivery charge below that (₹)" rules={[{ required: true }]}><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="codLimit" label="Cash on delivery up to (₹)" rules={[{ required: true }]}><InputNumber min={0} className="!w-full" /></Form.Item>
              <Form.Item name="gstRate" label="GST rate (%)" rules={[{ required: true }]}><InputNumber min={0} max={28} className="!w-full" /></Form.Item>
            </div>
          </section>
          <section className="card p-5">
            <h2 className="mb-4 card-title">Website</h2>
            <div className="grid gap-x-3 sm:grid-cols-2">
              <Form.Item name="maxWebsiteProducts" label="Maximum products on website (0 = no limit)"><InputNumber min={0} precision={0} className="!w-full" /></Form.Item>
              <Form.Item name="returnDays" label="Return window (days)" rules={[{ required: true }]}><InputNumber min={0} max={60} precision={0} className="!w-full" /></Form.Item>
            </div>
            <Form.Item
              name="hideOutOfStock"
              label="Hide out-of-stock products on the website"
              valuePropName="checked"
              extra={`On: sold-out products disappear from the website and come back by themselves when stock returns. Now ${(data?.counts?.outOfStock ?? 0).toLocaleString('en-IN')} products are out of stock.`}
            >
              <Switch />
            </Form.Item>
            <Form.Item name="announcement" label="Top bar text"><Input maxLength={200} showCount placeholder="Free delivery above ₹999 | 7 day returns" /></Form.Item>
          </section>
          <section className="card p-5 xl:col-span-2">
            <h2 className="mb-1 card-title">Pincodes we do not deliver to</h2>
            <p className="mb-4 text-[12.5px]">Type a full pincode (110001) or its first 2 to 5 digits (19 blocks all pincodes starting with 19), then press Enter.</p>
            <Form.Item name="unserviceablePincodes" rules={[{ validator: (_, v) => ((v || []).every((p) => /^[0-9]{2,6}$/.test(p)) ? Promise.resolve() : Promise.reject(new Error('Use digits only, 2 to 6 of them'))) }]}>
              <Select mode="tags" tokenSeparators={[',', ' ']} placeholder="e.g. 194, 737101" open={false} />
            </Form.Item>
          </section>
        </div>
      </Form>
    </Page>
  )
}
