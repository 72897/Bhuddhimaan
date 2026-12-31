import { PricingTable } from '@clerk/clerk-react'

const Upgrade = () => (
  <div className="h-full w-full overflow-y-auto bg-gray-100 p-6 dark:bg-gray-900 scroll-hidden">
    <div className="mx-auto max-w-3xl pt-10">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Choose your plan</h1>
      <p className="mt-1 mb-8 text-sm text-gray-500 dark:text-gray-400">
        Premium removes the limit on AI uses.
      </p>
      <PricingTable newSubscriptionRedirectUrl="/ai" />
    </div>
  </div>
)

export default Upgrade
