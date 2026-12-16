import React from 'react'

type PricingOption = {
  title: string
  price: string
  features: { feature: string }[]
  note: string
  popular?: boolean | null
}

type PricingProps = {
  title: string
  description: string
  pricingOptions: PricingOption[]
}

function cardWidthClass(count: number): string {
  if (count >= 4) return 'w-full p-4 md:w-1/2 xl:w-1/4'
  if (count === 3) return 'w-full p-4 md:w-1/2 lg:w-1/3'
  if (count === 2) return 'w-full p-4 md:w-1/2'
  return 'w-full p-4'
}

export const DhPricingBlock: React.FC<PricingProps> = ({
  title = 'Pricing',
  description = 'We have a range of options to suit your budget and schedule.',
  pricingOptions = [],
}) => {
  const count = pricingOptions.length

  return (
    <section className="body-font min-h-screen overflow-hidden text-muted-foreground">
      {/* py-28 clears the absolute/fixed navbar on pages without a hero */}
      <div className="container mx-auto px-4 py-28 sm:px-6 lg:px-8">
        <div className="mb-8 flex w-full flex-col text-left">
          <h1 className="title-font mb-2 text-2xl font-medium text-foreground lg:text-3xl">
            {title}
          </h1>
          <p className="text-base leading-relaxed text-gray-600">{description}</p>
        </div>
        <div className="-m-4 flex flex-wrap">
          {pricingOptions.map((option, index) => {
            const isPopular = Boolean(option.popular)

            return (
              <div key={index} className={cardWidthClass(count)}>
                <div
                  className={`relative flex h-full flex-col overflow-hidden rounded-lg border-2 p-6 ${
                    isPopular ? 'border-indigo-500' : 'border-border'
                  }`}
                >
                  {isPopular ? (
                    <span className="absolute right-0 top-0 rounded-bl bg-indigo-500 px-3 py-1 text-xs tracking-widest text-white">
                      Popular
                    </span>
                  ) : null}
                  <h2 className="title-font mb-1 text-base font-medium tracking-widest sm:text-lg">
                    {option.title}
                  </h2>
                  <h1 className="mb-4 border-b border-border pb-4 text-4xl leading-none text-foreground sm:text-5xl">
                    {option.price}
                  </h1>
                  {option.features.map((feature, idx) => (
                    <p key={idx} className="mb-2 flex items-start text-muted-foreground">
                      <span className="mr-2 mt-1 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <svg
                          fill="none"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                          className="h-3 w-3"
                          viewBox="0 0 24 24"
                        >
                          <path d="M20 6L9 17l-5-5"></path>
                        </svg>
                      </span>
                      {feature.feature}
                    </p>
                  ))}
                  <p className="mt-3 text-xs text-muted-foreground">{option.note}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
