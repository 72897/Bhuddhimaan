import React, { useEffect } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Protect, SignOutButton, useClerk, useUser } from '@clerk/clerk-react'

import {
  HiHome,
  HiPencil,
  HiHashtag,
  HiPhotograph,
  HiScissors,
  HiDocumentText,
  HiUserGroup,
  HiChartPie,
  HiCode,
  HiShieldCheck,
  HiCalendar,
  HiX
} from 'react-icons/hi';
import { CiEraser, CiLogout } from 'react-icons/ci';
import UsageCard from './UsageCard';
import profileImg from '../assets/profile_img_1.png';
import logo from '../assets/logo1.png';

const navItems = [
  { to: '/ai', label: 'Dashboard', Icon: HiHome },
  { to: '/ai/write-article', label: 'Write Article', Icon: HiPencil },
  { to: '/ai/content-calendar', label: 'Content Calendar', Icon: HiCalendar },
  { to: '/ai/blog-titles', label: 'Blog Titles', Icon: HiHashtag },
  { to: '/ai/generate-images', label: 'Generate Images', Icon: HiPhotograph },
  { to: '/ai/remove-background', label: 'Remove Background', Icon: CiEraser },
  { to: '/ai/remove-object', label: 'Remove Object', Icon: HiScissors },
  { to: '/ai/review-resume', label: 'Review Resume', Icon: HiDocumentText },
  { to: '/ai/generate-excel-chart', label: 'Excel Chart Generator', Icon: HiChartPie },
  { to: '/ai/generate-website', label: 'Website Generator', Icon: HiCode },
  { to: '/ai/brand-hub', label: 'Brand Hub', Icon: HiShieldCheck },
  { to: '/ai/community', label: 'Community', Icon: HiUserGroup },
]

const Sidebar = ({ sidebar, setSidebar }) => {
  const { user } = useUser();
  const { openUserProfile } = useClerk(); // ✅ added
  const userName = user?.fullName || 'User Profile';

  useEffect(() => {
    if (!sidebar) return
    const onKeyDown = (event) => event.key === 'Escape' && setSidebar(false)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebar, setSidebar])

  return (
    <>
      {/* Tapping outside closes the menu on phones and tablets */}
      {sidebar && (
        <div className='fixed inset-0 z-40 bg-black/60 lg:hidden' onClick={() => setSidebar(false)} />
      )}
      <aside
        className={`w-64 max-w-[85vw] shrink-0 flex flex-col overflow-y-auto border-l border-gray-800 bg-gray-900
          max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-50 max-lg:transition-[translate,visibility] max-lg:duration-300
          ${sidebar ? '' : 'max-lg:invisible max-lg:translate-x-full'}`}
      >
        <div className='w-full flex-1 px-4 py-5 short:py-3'>
          <div className='mb-4 short:mb-2 flex items-center justify-between'>
            <Link to='/' aria-label='Home'>
              <img src={logo} alt='Logo' className='h-10 w-auto' />
            </Link>
            <button
              type='button'
              aria-label='Close menu'
              onClick={() => setSidebar(false)}
              className='cursor-pointer rounded-lg bg-gray-800 p-2 text-gray-200 hover:bg-gray-700 lg:hidden'
            >
              <HiX className='w-5 h-5' />
            </button>
          </div>

          {/* User Profile Section */}
          <div className="text-center mb-5 short:hidden">
            <img
              src={user?.imageUrl || profileImg}
              alt="User avatar"
              className="w-16 h-16 rounded-full mx-auto object-cover border-2 border-gray-200 shadow-sm"
            />
            <h1 className="mt-2 text-center text-white font-medium text-sm">
              {userName}
            </h1>
          </div>

          <UsageCard onNavigate={() => setSidebar(false)} />

          {/* Navigation Items */}
          <nav className="space-y-1 short:space-y-0.5">
            <div className="text-xs text-white mb-2 short:hidden">
              Navigation Items ({navItems.length})
            </div>
            {navItems.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/ai'}
                onClick={() => setSidebar(false)}
                className={({ isActive }) =>
                  `px-3 py-2 short:py-1.5 short:min-h-0 flex items-center gap-3 rounded-lg transition-all duration-200 ${isActive
                    ? 'btn-primary w-full shadow-sm'
                    : 'text-white hover:bg-gray-50 hover:text-gray-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {Icon ? (
                      <Icon
                        className={`w-5 h-5 shrink-0 ${isActive ? 'text-gray-900' : 'text-gray-400'}`}
                      />
                    ) : (
                      <div className="w-5 h-5 bg-gray-300 rounded flex items-center justify-center text-xs text-gray-600">
                        {label.charAt(0)}
                      </div>
                    )}
                    <span className="font-medium text-sm">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Sign Out */}
        <div className='w-full border-t border-gray-800 p-4 short:py-2.5 flex items-center justify-between gap-3'>
          <div
            onClick={() => openUserProfile()} // ✅ fixed
            className='flex min-w-0 gap-2 items-center cursor-pointer'
          >
            <img
              src={user?.imageUrl || profileImg}
              alt="User avatar"
              className="w-8 h-8 shrink-0 rounded-full object-cover"
            />
            <div className='min-w-0'>
              <h1 className='truncate text-sm font-medium text-white'>{userName}</h1>
              <p className='text-xs text-white'>
                <Protect plan='premium' fallback="Free">Premium</Protect> Plan
              </p>
            </div>
          </div>

          {/* ✅ Proper SignOutButton usage */}
          <SignOutButton>
            <button aria-label="Sign out" className="shrink-0 cursor-pointer rounded-md p-2 hover:bg-gray-800"><CiLogout className="h-5 w-5 text-white" /></button>
          </SignOutButton>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
