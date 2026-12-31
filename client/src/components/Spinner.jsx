const Spinner = ({ className = '' }) => (
  <div role='status' aria-label='Loading' className={`flex items-center justify-center ${className}`}>
    <span className='w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin'></span>
  </div>
)

export default Spinner
