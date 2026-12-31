import React, { useCallback, useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import { 
  Calendar, 
  Clock, 
  Trash2, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Edit, 
  Linkedin, 
  Twitter, 
  Instagram,
  Sparkles
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { getErrorMessage, toDateString } from '../lib/api'

// Where older versions kept the posts
const LEGACY_KEY = 'buddhimaan_scheduled_posts'

const ContentCalendar = () => {
  // Calendar state
  const [currentDate, setCurrentDate] = useState(new Date())
  const [posts, setPosts] = useState([])
  const [selectedPost, setSelectedPost] = useState(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isAddOpen, setIsAddOpen] = useState(false)
  
  // Form states
  const [formDate, setFormDate] = useState('')
  const [formTime, setFormTime] = useState('09:00')
  const [formChannel, setFormChannel] = useState('linkedin')
  const [formContent, setFormContent] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { getToken } = useAuth()

  const request = useCallback(async (method, path = '', data) => {
    const response = await axios({
      method,
      url: `/api/calendar${path}`,
      data,
      headers: { Authorization: `Bearer ${await getToken()}` },
    })
    return response.data
  }, [getToken])

  useEffect(() => {
    let cancelled = false

    // Moves posts saved in this browser into the account, once
    const importLegacyPosts = async () => {
      let saved
      try {
        saved = JSON.parse(localStorage.getItem(LEGACY_KEY))
      } catch {
        return
      }
      if (!Array.isArray(saved) || !saved.length) return
      const { accepted } = await request('post', '/import', { posts: saved.slice(0, 200) })
      const left = saved.filter((post) => !accepted.includes(post?.id))
      if (left.length) localStorage.setItem(LEGACY_KEY, JSON.stringify(left))
      else localStorage.removeItem(LEGACY_KEY)
    }

    const load = async () => {
      try {
        await importLegacyPosts()
      } catch (error) {
        console.error('Failed to import saved posts:', error) // kept in the browser for next time
      }
      try {
        const data = await request('get')
        if (!cancelled) setPosts(data.posts)
      } catch (error) {
        if (!cancelled) toast.error(getErrorMessage(error))
      }
      if (!cancelled) setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [request])

  // Get days in current month
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayIndex = new Date(year, month, 1).getDay()

  // Month navigation
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1))
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  // Format date helper (YYYY-MM-DD)
  const getLocalDateString = (dayNum) => {
    const d = new Date(year, month, dayNum)
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  // Handle Drag & Drop rescheduling
  const handleDragStart = (e, postId) => {
    e.dataTransfer.setData('text/plain', postId)
  }

  const handleDrop = async (e, targetDateStr) => {
    e.preventDefault()
    const postId = e.dataTransfer.getData('text/plain')
    const post = posts.find(p => String(p.id) === postId)
    if (!post || post.date === targetDateStr) return

    const replace = (next) => setPosts(current => current.map(p => (p.id === post.id ? next : p)))
    const moved = { ...post, date: targetDateStr }
    replace(moved) // show the move at once, undo it if saving fails
    try {
      await request('put', `/${post.id}`, moved)
      toast.success(`Rescheduled to ${targetDateStr}`)
    } catch (error) {
      replace(post)
      toast.error(getErrorMessage(error))
    }
  }

  // Runs a change against the server and reports a failure
  const save = async (action) => {
    setSaving(true)
    try {
      await action()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const formPost = { date: formDate, time: formTime, channel: formChannel, content: formContent }

  // Create new post manually
  const handleAddPost = (e) => {
    e.preventDefault()
    if (!formContent.trim() || !formDate) {
      toast.error('Please enter content and date.')
      return
    }

    save(async () => {
      const { post } = await request('post', '', formPost)
      setPosts(current => [...current, post])
      setIsAddOpen(false)
      resetForm()
      toast.success('Post scheduled successfully!')
    })
  }

  // Update existing post
  const handleUpdatePost = (e) => {
    e.preventDefault()
    if (!formContent.trim() || !formDate) {
      toast.error('Please fill in all fields.')
      return
    }

    save(async () => {
      const { post } = await request('put', `/${selectedPost.id}`, formPost)
      setPosts(current => current.map(p => (p.id === post.id ? post : p)))
      setIsEditOpen(false)
      setSelectedPost(null)
      resetForm()
      toast.success('Post updated!')
    })
  }

  // Delete post
  const handleDeletePost = (postId) => {
    save(async () => {
      await request('delete', `/${postId}`)
      setPosts(current => current.filter(p => p.id !== postId))
      setIsEditOpen(false)
      setSelectedPost(null)
      toast.success('Post removed from calendar')
    })
  }

  const resetForm = () => {
    setFormDate('')
    setFormTime('09:00')
    setFormChannel('linkedin')
    setFormContent('')
  }

  const openAddModal = (dateStr = '') => {
    resetForm()
    if (dateStr) {
      setFormDate(dateStr)
    } else {
      const todayStr = toDateString()
      setFormDate(todayStr)
    }
    setIsAddOpen(true)
  }

  const openEditModal = (post) => {
    setSelectedPost(post)
    setFormDate(post.date)
    setFormTime(post.time)
    setFormChannel(post.channel)
    setFormContent(post.content)
    setIsEditOpen(true)
  }

  // Get channel styles
  const getChannelStyle = (channel) => {
    switch (channel) {
      case 'linkedin':
        return {
          bg: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-800 dark:bg-blue-950/30 dark:border-blue-500/20 dark:text-blue-300 font-semibold shadow-xs',
          badge: 'bg-blue-600 text-white',
          Icon: Linkedin
        }
      case 'twitter':
        return {
          bg: 'bg-gray-50 border-gray-300 hover:bg-gray-100 text-gray-800 dark:bg-gray-800/60 dark:hover:bg-gray-700/60 dark:border-gray-700/30 dark:text-gray-200 font-semibold shadow-xs',
          badge: 'bg-black text-white dark:bg-white dark:text-black',
          Icon: Twitter
        }
      case 'instagram':
        return {
          bg: 'bg-pink-50 border-pink-200 hover:bg-pink-100 text-pink-900 dark:bg-pink-950/30 dark:border-pink-500/20 dark:text-pink-300 font-semibold shadow-xs',
          badge: 'bg-gradient-to-tr from-yellow-500 via-red-500 to-purple-500 text-white',
          Icon: Instagram
        }
      default:
        return {
          bg: 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800 dark:bg-slate-900/40 dark:border-slate-700/30 dark:text-slate-300 font-semibold',
          badge: 'bg-slate-600 text-white',
          Icon: Calendar
        }
    }
  }

  // Generate calendar grid array
  const gridCells = []
  
  // Empty padding cells for start of month
  for (let i = 0; i < firstDayIndex; i++) {
    gridCells.push({ type: 'empty', id: `empty-${i}` })
  }

  // Days of the month
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = getLocalDateString(d)
    const dayPosts = posts
      .filter(p => p.date === dateStr)
      .sort((a, b) => a.time.localeCompare(b.time))
    gridCells.push({
      type: 'day',
      dayNum: d,
      dateStr,
      dayPosts
    })
  }

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div className="h-full w-full overflow-y-auto p-4 sm:p-6 text-slate-700 bg-gray-100 dark:bg-gray-900 lg:flex lg:flex-col">
      {/* Header */}
      <div className="max-w-7xl mx-auto w-full flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 short:mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-indigo-500" />
            Content Campaign Calendar
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-0.5 text-xs">
            {loading ? 'Loading your posts…' : 'Plan posts and drag them to reschedule. Posts are not published automatically.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:shrink-0">
          <div className="flex bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 p-1 rounded-lg items-center shadow-xs">
            <button 
              onClick={prevMonth}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-md text-gray-500 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-bold text-xs min-w-[120px] text-center text-gray-700 dark:text-slate-200">
              {monthNames[month]} {year}
            </span>
            <button 
              onClick={nextMonth}
              className="p-1.5 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-md text-gray-500 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button 
            onClick={() => openAddModal()}
            className="flex items-center gap-1.5 whitespace-nowrap bg-gradient-to-r from-blue-600 to-blue-500 text-white font-bold py-2 px-4 rounded-lg shadow-xs hover:opacity-95 transition cursor-pointer text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule Post</span>
          </button>
        </div>
      </div>

      {/* Main Calendar Grid */}
      <div className="max-w-7xl mx-auto w-full bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-sm mb-4 lg:mb-0 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <div className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        {/* Weekday Titles */}
        <div className="grid grid-cols-7 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/80">
          {weekdays.map((w, idx) => (
            <div 
              key={w} 
              className={`p-2.5 short:p-1.5 max-md:px-0 text-center text-xs font-bold md:tracking-wider uppercase ${
                idx === 0 || idx === 6 ? 'text-gray-400' : 'text-gray-500'
              }`}
            >
              {w}
            </div>
          ))}
        </div>

        {/* Cells Grid */}
        <div className="grid grid-cols-7 grid-flow-row auto-rows-[88px] md:auto-rows-[136px] lg:min-h-0 lg:flex-1 lg:auto-rows-[minmax(72px,1fr)] bg-white dark:bg-slate-950/20">
          {gridCells.map((cell) => {
            if (cell.type === 'empty') {
              return (
                <div 
                  key={cell.id} 
                  className="bg-gray-50/40 dark:bg-slate-950/40 border-r border-b border-gray-100 dark:border-slate-900/60 opacity-30"
                />
              )
            }

            const isToday = 
              new Date().getDate() === cell.dayNum && 
              new Date().getMonth() === month && 
              new Date().getFullYear() === year

            return (
              <div 
                key={cell.dateStr}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, cell.dateStr)}
                className={`group relative min-w-0 min-h-0 p-0.5 md:p-2 short:p-1.5 border-r border-b border-gray-100 dark:border-slate-900/80 hover:bg-gray-50/50 dark:hover:bg-slate-900/20 transition-all flex flex-col justify-between ${
                  isToday ? 'bg-blue-50/25 dark:bg-slate-900/10 shadow-[inset_0_0_6px_rgba(59,130,246,0.08)]' : ''
                }`}
              >
                {/* Cell Day Header */}
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-extrabold ${
                    isToday 
                      ? 'w-5 h-5 flex items-center justify-center bg-blue-600 text-white rounded-full' 
                      : 'text-gray-400 dark:text-slate-400'
                  }`}>
                    {cell.dayNum}
                  </span>
                  {cell.dayPosts.length > 2 && (
                    <span className="ml-auto mr-1 text-xs text-slate-400 max-md:hidden">{cell.dayPosts.length} posts</span>
                  )}
                  
                  {/* Hover Quick Schedule Button */}
                  <button 
                    onClick={() => openAddModal(cell.dateStr)}
                    aria-label={`Schedule a post on ${cell.dateStr}`}
                    className="[@media(hover:hover)]:opacity-0 group-hover:opacity-100! focus-visible:opacity-100! p-0.5 hover:bg-gray-200 dark:hover:bg-slate-800 rounded text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Scheduled Posts Area */}
                <div className="flex-1 min-h-0 overflow-y-auto max-md:flex max-md:flex-wrap max-md:content-start max-md:gap-0.5 md:space-y-1">
                  {cell.dayPosts.map((post) => {
                    const style = getChannelStyle(post.channel)
                    const ChannelIcon = style.Icon
                    return (
                      <div 
                        key={post.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, post.id)}
                        onClick={() => openEditModal(post)}
                        title={`${post.time} - ${post.content}`}
                        className={`relative p-0.5 md:p-1.5 rounded border text-left cursor-grab active:cursor-grabbing transition-all select-none flex items-center gap-1.5 text-xs ${style.bg}`}
                      >
                        <div className={`p-0.5 rounded ${style.badge} flex-shrink-0`}>
                          <ChannelIcon className="w-2.5 h-2.5" />
                        </div>
                        <span className="truncate font-semibold flex-1 max-md:sr-only">
                          {post.time} - {post.content}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
        </div>
      </div>

      {/* Modal - Edit / Delete / View details */}
      {isEditOpen && selectedPost && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg max-h-full overflow-y-auto text-slate-200 shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className={`p-1.5 rounded-lg ${getChannelStyle(formChannel).badge} text-white`}>
                  {React.createElement(getChannelStyle(formChannel).Icon, { className: 'w-4 h-4' })}
                </span>
                <h3 className="text-lg font-bold capitalize">{formChannel} Post Details</h3>
              </div>
              <button 
                onClick={() => { setIsEditOpen(false); setSelectedPost(null); }}
                className="text-slate-400 hover:text-slate-200 p-1 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdatePost} className="p-5 space-y-4">
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Scheduled Date</label>
                  <input 
                    type="date" 
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Scheduled Time</label>
                  <input 
                    type="time" 
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {['linkedin', 'twitter', 'instagram'].map((chan) => (
                    <button
                      key={chan}
                      type="button"
                      onClick={() => setFormChannel(chan)}
                      className={`min-w-0 py-2 px-1.5 rounded-lg border text-xs sm:text-sm font-semibold capitalize flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        formChannel === chan
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      {React.createElement(getChannelStyle(chan).Icon, { className: 'w-4 h-4' })}
                      <span>{chan}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Post Content</label>
                <textarea 
                  rows="6"
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors resize-none"
                  required
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeletePost(selectedPost.id)}
                  className="flex items-center gap-1.5 bg-red-950/40 text-red-400 border border-red-500/20 hover:bg-red-900/40 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Post</span>
                </button>
                
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsEditOpen(false); setSelectedPost(null); }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-sm font-bold transition-colors shadow-md shadow-indigo-500/10 cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal - Add New Post */}
      {isAddOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg max-h-full overflow-y-auto text-slate-200 shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-400" />
                <h3 className="text-lg font-bold">Schedule Social Post</h3>
              </div>
              <button 
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPost} className="p-5 space-y-4">
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Scheduled Date</label>
                  <input 
                    type="date" 
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Scheduled Time</label>
                  <input 
                    type="time" 
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {['linkedin', 'twitter', 'instagram'].map((chan) => (
                    <button
                      key={chan}
                      type="button"
                      onClick={() => setFormChannel(chan)}
                      className={`min-w-0 py-2 px-1.5 rounded-lg border text-xs sm:text-sm font-semibold capitalize flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        formChannel === chan
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      {React.createElement(getChannelStyle(chan).Icon, { className: 'w-4 h-4' })}
                      <span>{chan}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Post Content</label>
                <textarea 
                  rows="5"
                  value={formContent}
                  placeholder="What would you like to schedule?"
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none transition-colors resize-none"
                  required
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                    disabled={saving}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-sm font-bold transition-colors shadow-md shadow-indigo-500/10 cursor-pointer"
                >
                  Schedule Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ContentCalendar
