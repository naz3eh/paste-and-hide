export function normalizeLine(text: string): string {
  let result = ""
  let tokenStart = 0

  const normalizeToken = (token: string) => {
    const digitCount = (token.match(/[0-9]/g) ?? []).length
    if (digitCount < 3) return token
    return token.replace(/[OoIl|]/g, (character) => {
      if (character === "O" || character === "o") return "0"
      return "1"
    })
  }

  for (let index = 0; index <= text.length; index += 1) {
    if (index === text.length || /\s/.test(text[index])) {
      result += normalizeToken(text.slice(tokenStart, index))
      if (index < text.length) result += text[index]
      tokenStart = index + 1
    }
  }

  return result
}
