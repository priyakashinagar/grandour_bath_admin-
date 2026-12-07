import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { App as AntApp, ConfigProvider, Spin } from 'antd'
import { StyleProvider } from '@ant-design/cssinjs'
import { AuthProvider, useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Orders = lazy(() => import('./pages/Orders'))
const Returns = lazy(() => import('./pages/Returns'))
const Products = lazy(() => import('./pages/Products'))
const Categories = lazy(() => import('./pages/Catalog').then((m) => ({ default: m.Categories })))
const Brands = lazy(() => import('./pages/Catalog').then((m) => ({ default: m.Brands })))
const Banners = lazy(() => import('./pages/Catalog').then((m) => ({ default: m.Banners })))
const Coupons = lazy(() => import('./pages/Coupons'))
const Customers = lazy(() => import('./pages/Customers'))
const Reviews = lazy(() => import('./pages/Community').then((m) => ({ default: m.Reviews })))
const Questions = lazy(() => import('./pages/Community').then((m) => ({ default: m.Questions })))
const Enquiries = lazy(() => import('./pages/Community').then((m) => ({ default: m.Enquiries })))
const Subscribers = lazy(() => import('./pages/Community').then((m) => ({ default: m.Subscribers })))
const Settings = lazy(() => import('./pages/Settings'))
const Content = lazy(() => import('./pages/Content'))
const Logs = lazy(() => import('./pages/Logs'))

// Compact, neutral theme; Grandeur gold is the only accent
const theme = {
  token: {
    colorPrimary: '#A8741A',
    colorInfo: '#A8741A',
    colorSuccess: '#1F8A4C',
    colorError: '#C8372D',
    colorWarning: '#C77700',
    colorLink: '#855B12',
    colorTextBase: '#18171A',
    colorText: '#2B2A28',
    colorTextSecondary: '#6B6964',
    colorBorder: '#E2DFD8',
    colorBorderSecondary: '#EEECE7',
    colorBgLayout: '#F6F5F2',
    colorBgSpotlight: '#141312',
    fontFamily: '"Inter", "DM Sans", system-ui, sans-serif',
    fontSize: 13,
    fontSizeSM: 12,
    controlHeight: 32,
    controlHeightSM: 26,
    controlHeightLG: 38,
    borderRadius: 6,
    borderRadiusLG: 10,
    boxShadow: '0 1px 2px rgba(20,19,18,.04), 0 4px 16px rgba(20,19,18,.06)',
  },
  components: {
    Button: { fontWeight: 500, primaryShadow: 'none', defaultShadow: 'none', dangerShadow: 'none' },
    Table: {
      headerBg: '#FAFAF8',
      headerColor: '#6B6964',
      headerSplitColor: 'transparent',
      rowHoverBg: '#FAF8F3',
      cellPaddingBlock: 9,
      cellPaddingInline: 12,
      cellPaddingBlockSM: 6,
      cellPaddingInlineSM: 10,
      borderColor: '#EEECE7',
      cellFontSize: 12.5,
    },
    Tabs: { itemSelectedColor: '#855B12', inkBarColor: '#A8741A', horizontalItemPadding: '8px 0' },
    Segmented: { itemSelectedBg: '#ffffff', trackBg: '#EEECE7', itemColor: '#6B6964', itemSelectedColor: '#18171A' },
    Tag: { defaultBg: '#F4F3EF', defaultColor: '#4B4A47' },
    Drawer: { colorBgElevated: '#ffffff' },
    Descriptions: { labelBg: '#FAFAF8', itemPaddingBottom: 6 },
    Card: { paddingLG: 16 },
  },
}

function Loading() {
  return (
    <div className="grid h-full place-items-center">
      <Spin size="large" />
    </div>
  )
}

function Protected() {
  const { user, checking } = useAuth()
  if (checking) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  return <Layout />
}

export default function App() {
  return (
    <StyleProvider layer>
      <ConfigProvider theme={theme}>
        <AntApp className="h-full">
          <AuthProvider>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route element={<Protected />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/orders" element={<Orders />} />
                  <Route path="/returns" element={<Returns />} />
                  <Route path="/products" element={<Products />} />
                  <Route path="/categories" element={<Categories />} />
                  <Route path="/brands" element={<Brands />} />
                  <Route path="/banners" element={<Banners />} />
                  <Route path="/coupons" element={<Coupons />} />
                  <Route path="/customers" element={<Customers />} />
                  <Route path="/reviews" element={<Reviews />} />
                  <Route path="/questions" element={<Questions />} />
                  <Route path="/enquiries" element={<Enquiries />} />
                  <Route path="/subscribers" element={<Subscribers />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/content" element={<Content />} />
                  <Route path="/logs" element={<Logs />} />
                </Route>
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </AntApp>
      </ConfigProvider>
    </StyleProvider>
  )
}
