import React from 'react'
import { useNavigate } from 'react-router-dom'
import { HiArrowRight } from 'react-icons/hi'
import { useClerk, UserButton, useUser } from '@clerk/clerk-react'
import { Button } from './ui/button'
import logo from '../assets/logo1.png'

const Navbar = () => {
  const navigate = useNavigate()
  const { user } = useUser()
  const { openSignIn } = useClerk()

  return (
    <div className='fixed top-0 z-50 w-full border-b border-white/5 bg-gray-900/85 backdrop-blur-md flex justify-between
    items-center py-3 px-4 sm:px-20 xl:px-32'>
      <img src={logo} alt="logo" className='h-12 w-auto cursor-pointer' onClick={() => navigate('/')} />
      {
        user ? (
          <UserButton />
        ) : (
          <Button onClick={() => openSignIn()} className='btn-primary'>Get started <HiArrowRight className='w-4 h-4' /></Button>

        )
      }


    </div>
  )
}

export default Navbar         