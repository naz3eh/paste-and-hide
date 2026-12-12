const verhoeffD = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]

const verhoeffP = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

function digitsOnly(digits: string): boolean {
  return digits.length > 0 && /^\d+$/.test(digits)
}

export function luhn(digits: string): boolean {
  if (!digitsOnly(digits)) return false
  let sum = 0
  let doubleDigit = false
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let value = digits.charCodeAt(index) - 48
    if (doubleDigit) {
      value *= 2
      if (value > 9) value -= 9
    }
    sum += value
    doubleDigit = !doubleDigit
  }
  return sum % 10 === 0
}

export function verhoeff(digits: string): boolean {
  if (!digitsOnly(digits)) return false
  let checksum = 0
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    const position = digits.length - 1 - index
    const digit = digits.charCodeAt(index) - 48
    checksum = verhoeffD[checksum][verhoeffP[position % 8][digit]]
  }
  return checksum === 0
}
