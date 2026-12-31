import React from 'react'
import { Button } from './ui/button'
import gradientBackground from '../assets/pattern.png';
import Card from './share';
import logo from '../assets/logo1.png'
import axios from "axios";
import { getErrorMessage } from "../lib/api";
import toast from "react-hot-toast";




const Footer = () => {


//// subscription state
//////
////
//// Subscription state
const [email, setEmail] = React.useState("");
const [loading, setLoading] = React.useState(false);

const handleSubscribe = async () => {
  if (!email) {
    toast.error("Enter a valid email");
    return;
  }

  try {
    setLoading(true);

    const { data } = await axios.post("/api/subscribe", { email });

    if (data.success) {
      toast.success("Subscribed successfully!");
      setEmail("");
    } else {
      toast.error("Subscription failed");
    }
  } catch (error) {
    toast.error(getErrorMessage(error));
  } finally {
    setLoading(false);
  }
};





  return (
  <div
    style={{ backgroundImage: `url(${gradientBackground})` }}
  >


  <footer className="px-6 md:px-16 lg:px-24 xl:px-32 pt-12 w-full  text-gray-700 border-t border-gray-300  bg-gray-100 dark:bg-gray-900">
      
      {/* Top Section */}
      <div className="flex flex-col xl:flex-row justify-between w-full gap-12 border-b border-gradient-to-r from-indigo-300 via-transparent to-indigo-300 pb-10">
        
        {/* Logo & Description */}
        <div className="md:max-w-sm">
          <img 
            className="h-22"
            src={logo} 
            alt="Logo" 
          />
          <p className="mt-1 text-sm leading-relaxed text-white">
            Experience the power of AI with <strong className="text-indigo-400">Buddhimaan</strong>.<br />
            Your intelligent digital companion.
          </p>
        </div>

        {/* Links & Newsletter */}
        <div className="flex-1 flex flex-col md:flex-row justify-between gap-10">
          
          {/* Company Links */}
          <div className="shrink-0 whitespace-nowrap">
            <h2 className="text-lg font-semibold text-primary mb-4">Company</h2>
            <ul className="text-sm space-y-2 text-white">
              {["Home", "About us", "Contact us", "Privacy policy"].map((item, i) => (
                <li key={i}>
                  <a 
                    href="#" 
                    className="hover:text-indigo-400 transition-colors duration-200"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>


          <div>
            <Card/>
          </div>

          {/* Newsletter */}
          <div className="min-w-0 max-w-md">
            <h2 className="text-lg font-semibold text-primary mb-4">Subscribe to our newsletter</h2>
            <p className="text-sm mb-4 text-white">
              Get the latest news, articles, and resources, sent weekly to your inbox.
            </p>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none w-full sm:max-w-xs h-10 rounded-md px-3 text-sm text-white placeholder-gray-400"
                  type="email" 
                  placeholder="Enter your email" 
                />

                <button
                  onClick={handleSubscribe}
                  className="btn-primary w-full sm:w-auto h-10 px-6 transition-all duration-200"
                  disabled={loading}
                >
                  {loading ? "Subscribing..." : "Subscribe"}
                </button>
              </div>
          </div>
        </div>
      </div>

      {/* Footer Bottom */}
      <p className="pt-6 text-center text-xs md:text-sm text-white  pb-6">
        © 2025 <span className="text-indigo-400 font-semibold">Buddhimaan</span>. All rights reserved.
      </p>
    </footer>



  </div>
  )
}

export default Footer
