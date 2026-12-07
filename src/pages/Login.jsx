import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Alert, Button, Form, Input } from 'antd'
import { Lock, User } from 'lucide-react'
import { useAuth } from '../auth'
import logo from '../logo.png'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  if (user) return <Navigate to="/dashboard" replace />

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(201,162,79,.16),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <img src={logo} alt="" className="h-10 w-10 object-contain" />
            <span className="gold-text text-[15px] font-semibold tracking-[0.16em]">GRANDEUR BATH</span>
          </div>
          <div>
            <p className="max-w-sm text-[26px] font-semibold leading-snug text-white">Run the store from one place.</p>
            <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-white/50">Orders, dispatch, products, customers and website content for Grandeur Bath.</p>
          </div>
          <p className="text-[11px] text-white/30">Ishan Tubes Private Limited</p>
        </div>
      </div>

      <div className="grid place-items-center bg-white p-6">
        <div className="w-full max-w-[340px]">
          <img src={logo} alt="" className="mb-6 h-10 w-10 object-contain lg:hidden" />
          <h1 className="text-[20px] font-semibold">Sign in</h1>
          <p className="mb-6 mt-1 text-[12.5px] text-muted">Use your admin email or mobile number.</p>
          <Form
            layout="vertical"
            requiredMark={false}
            onFinish={async (v) => {
              setLoading(true)
              setError('')
              const res = await login(v.id.trim(), v.password)
              setLoading(false)
              if (!res.ok) setError(res.message)
              else navigate('/dashboard', { replace: true })
            }}
          >
            <Form.Item name="id" label="Email or mobile" rules={[{ required: true, message: 'Please enter your email or mobile' }]}>
              <Input size="large" prefix={<User size={15} className="text-muted" />} autoComplete="username" />
            </Form.Item>
            <Form.Item name="password" label="Password" rules={[{ required: true, message: 'Please enter your password' }]}>
              <Input.Password size="large" prefix={<Lock size={15} className="text-muted" />} autoComplete="current-password" />
            </Form.Item>
            {error && <Alert type="error" showIcon title={error} className="!mb-4" />}
            <Button type="primary" size="large" htmlType="submit" block loading={loading}>
              Sign in
            </Button>
          </Form>
        </div>
      </div>
    </div>
  )
}
