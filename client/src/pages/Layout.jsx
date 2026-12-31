import React, { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { HiMenu } from 'react-icons/hi'
import Sidebar from '../components/Sidebar'
import LimitDialog from '../components/LimitDialog'
import { SignIn, useUser } from '@clerk/clerk-react'
import logo from '../assets/logo1.png'




const Layout = () => {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [sidebar, setSidebar] = useState(false)
  const { isLoaded, user } = useUser();

  if (!isLoaded) {
    return (
      <div className='flex items-center justify-center h-dvh'>
        <span className='w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin'></span>
      </div>
    )
  }

  return user ? (
    <div className='flex flex-col h-dvh overflow-hidden bg-gray-100 dark:bg-gray-900'>
      {/* Top bar on phones and tablets. On wider screens the sidebar holds the logo */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-gray-800 px-4 lg:hidden">
        <img
          src={logo}
          alt="Logo"
          onClick={() => navigate('/')}
          className="h-10 w-auto cursor-pointer"
        />
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setSidebar(true)}
          className="cursor-pointer rounded-lg bg-gray-800 p-2 text-gray-200 transition hover:bg-gray-700"
        >
          <HiMenu className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <div className='flex-1 min-h-0 w-full flex'>
        <div className='flex-1 min-w-0 bg-gray-100 dark:bg-gray-900 overflow-hidden h-full'>
          <Outlet />
        </div>
        <Sidebar sidebar={sidebar} setSidebar={setSidebar} />
      </div>
      <LimitDialog />
    </div>
  ) : (
    <div className='flex items-center justify-center min-h-dvh p-4'>
      <SignIn routing='hash' fallbackRedirectUrl={pathname} signUpFallbackRedirectUrl={pathname} />
    </div>
  )
}

export default Layout
