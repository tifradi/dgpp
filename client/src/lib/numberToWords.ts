const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const TEENS = [
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const SCALES = ['', 'Thousand', 'Million', 'Billion', 'Trillion', 'Quadrillion']

function threeDigitsToWords(n: number): string {
  const parts: string[] = []
  const hundreds = Math.floor(n / 100)
  const remainder = n % 100
  if (hundreds > 0) parts.push(`${ONES[hundreds]} Hundred`)
  if (remainder >= 10 && remainder < 20) {
    parts.push(TEENS[remainder - 10])
  } else {
    const tens = Math.floor(remainder / 10)
    const ones = remainder % 10
    if (tens > 0) parts.push(TENS[tens])
    if (ones > 0) parts.push(ONES[ones])
  }
  return parts.join(' ')
}

function integerToWords(n: number): string {
  if (n === 0) return 'Zero'
  const groups: number[] = []
  let remaining = n
  while (remaining > 0) {
    groups.push(remaining % 1000)
    remaining = Math.floor(remaining / 1000)
  }
  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue
    const words = threeDigitsToWords(groups[i])
    parts.push(SCALES[i] ? `${words} ${SCALES[i]}` : words)
  }
  return parts.join(' ')
}

/** e.g. 130308176073.80 -> "One Hundred Thirty Billion ... Shillings and Eighty Cents" */
export function tzsAmountToWords(amount: number): string {
  const shillings = Math.floor(amount)
  const cents = Math.round((amount - shillings) * 100)
  const shillingsWords = `${integerToWords(shillings)} Shilling${shillings === 1 ? '' : 's'}`
  if (cents > 0) {
    return `${shillingsWords} and ${integerToWords(cents)} Cent${cents === 1 ? '' : 's'}`
  }
  return shillingsWords
}
