import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Spinner from './components/Spinner'
import Layout from './pages/Layout'
import Dashboard from './pages/Dashboard'
import { Toaster } from 'react-hot-toast'

// ✅ Import Mona Sans from @fontsource
import '@fontsource/mona-sans/400.css'
import '@fontsource/mona-sans/700.css'

// Loaded when visited, so opening the dashboard does not download every tool
const Home = lazy(() => import('./pages/Home'))
const WriteArticle = lazy(() => import('./pages/WriteArticle'))
const BlogTitles = lazy(() => import('./pages/BlogTitles'))
const GenerateImages = lazy(() => import('./pages/GenerateImages'))
const RemoveBackground = lazy(() => import('./pages/RemoveBackground'))
const RemoveObject = lazy(() => import('./pages/RemoveObject'))
const ReviewResume = lazy(() => import('./pages/ReviewResume'))
const Community = lazy(() => import('./pages/Community'))
const GenerateWebsite = lazy(() => import('./pages/GenerateWebsite'))
const GenerateExcelChart = lazy(() => import('./pages/GenerateExcelChart'))
const BrandHub = lazy(() => import('./pages/BrandHub'))
const ContentCalendar = lazy(() => import('./pages/ContentCalendar'))
const Upgrade = lazy(() => import('./pages/Upgrade'))

const App = () => {
  return (
    <div className='dark font-[Mona_Sans] antialiased bg-gray-100 dark:bg-gray-900 '>
      <Toaster position="bottom-center" />
      <Routes>
        <Route path='/' element={<Suspense fallback={<Spinner className='h-dvh' />}><Home /></Suspense>} />
        <Route path='/ai' element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path='write-article' element={<WriteArticle />} />
          <Route path='blog-titles' element={<BlogTitles />} />
          <Route path='generate-images' element={<GenerateImages />} />
          <Route path='remove-background' element={<RemoveBackground />} />
          <Route path='remove-object' element={<RemoveObject />} />
          <Route path='review-resume' element={<ReviewResume />} />
          <Route path='community' element={<Community />} />
          <Route path='generate-website' element={<GenerateWebsite />} />
          <Route path='generate-excel-chart' element={<GenerateExcelChart />} />
          <Route path='brand-hub' element={<BrandHub />} />
          <Route path='content-calendar' element={<ContentCalendar />} />
          <Route path='upgrade' element={<Upgrade />} />
        </Route>
        <Route path='*' element={<Navigate to='/' replace />} />
      </Routes>
    </div>
  )
}

export default App
