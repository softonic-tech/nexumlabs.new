import { useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { money } from '../lib/pricing'

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || ''
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

function PayForm({ amount, returnUrl, onSuccess, labels }) {
  const stripe = useStripe()
  const elements = useElements()
  const [ready, setReady] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')

  const onPay = async () => {
    if (!stripe || !elements || !ready) return
    setPaying(true)
    setError('')
    try {
      const { error: submitError } = await elements.submit()
      if (submitError) {
        setError(submitError.message || labels.cardError)
        return
      }

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      })

      if (confirmError) {
        setError(confirmError.message || labels.paymentFailed)
        return
      }

      if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
        await onSuccess(paymentIntent)
        return
      }

      setError(labels.paymentFailed)
    } catch (err) {
      setError(err?.message || labels.paymentFailed)
    } finally {
      setPaying(false)
    }
  }

  return (
    <div className="stripe-elements-pay">
      <h3>{labels.cardDetails}</h3>
      <PaymentElement
        onReady={() => setReady(true)}
        options={{
          paymentMethodOrder: ['card'],
          wallets: { applePay: 'never', googlePay: 'never' },
        }}
      />
      {error ? <p className="checkout-error">{error}</p> : null}
      <button
        type="button"
        className="checkout-submit"
        disabled={!stripe || !elements || !ready || paying}
        onClick={onPay}
      >
        {paying ? labels.processing : labels.payNow.replace('{amount}', money(amount))}
      </button>
      <p className="micro-note">{labels.secureNote}</p>
    </div>
  )
}

export default function StripeElementsPay({
  clientSecret,
  amount,
  returnUrl,
  onSuccess,
  labels,
}) {
  if (!stripePromise) {
    return (
      <p className="checkout-error">
        {labels.publishableMissing || 'Stripe publishable key is not configured.'}
      </p>
    )
  }

  if (!clientSecret) return null

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#2b2fd9',
            colorBackground: '#ffffff',
            colorText: '#0d0f15',
            colorDanger: '#b91c1c',
            borderRadius: '12px',
            fontFamily: 'Schibsted Grotesk, system-ui, sans-serif',
          },
        },
      }}
    >
      <PayForm amount={amount} returnUrl={returnUrl} onSuccess={onSuccess} labels={labels} />
    </Elements>
  )
}

export function isStripeElementsConfigured() {
  return Boolean(publishableKey)
}
