import React from 'react'
import { PricingTable } from '@clerk/clerk-react'
import gradientBackground from '../assets/pattern.png';



const Plan = () => {
  return (
   <div 
   style={{ backgroundImage: `url(${gradientBackground})` }}>

 <div className='max-w-2xl mx-auto px-4 py-20'>
      <div className='text-center'>
        <h2 className='text-primary-200 text-3xl sm:text-[42px] leading-tight font-semibold'>
          Choose Your Plan
        </h2>
        <p className='text-white max-w-lg mx-auto'>
          Start for free and scale up as you grow. Find the perfect plan for your content creation needs.
        </p>
      </div>

    
        <div className='mt-10'>
        <PricingTable className="bg-slate-200" />
      </div>
    


    </div>

   </div>



  )
}

export default Plan