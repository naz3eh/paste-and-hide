import type { Box, ImageDataLike } from "./types"

type Region = {
  x0: number
  y0: number
  x1: number
  y1: number
  width: number
  height: number
}

function regionFor(image: ImageDataLike, box: Box): Region {
  const x0 = Math.max(0, Math.floor(box.x))
  const y0 = Math.max(0, Math.floor(box.y))
  const x1 = Math.min(image.width, Math.ceil(box.x + box.width))
  const y1 = Math.min(image.height, Math.ceil(box.y + box.height))
  return {
    x0,
    y0,
    x1,
    y1,
    width: Math.max(0, x1 - x0),
    height: Math.max(0, y1 - y0),
  }
}

function writePixel(data: Uint8ClampedArray, index: number, rgba: number[]): void {
  data[index] = rgba[0]
  data[index + 1] = rgba[1]
  data[index + 2] = rgba[2]
  data[index + 3] = rgba[3]
}

function pixelateWithCellSize(image: ImageDataLike, box: Box, cellSize: number): void {
  const region = regionFor(image, box)
  if (region.width === 0 || region.height === 0) return

  const original = new Uint8ClampedArray(image.data)
  for (let cellY = region.y0; cellY < region.y1; cellY += cellSize) {
    for (let cellX = region.x0; cellX < region.x1; cellX += cellSize) {
      const endX = Math.min(region.x1, cellX + cellSize)
      const endY = Math.min(region.y1, cellY + cellSize)
      const sums = [0, 0, 0, 0]
      let count = 0
      for (let y = cellY; y < endY; y += 1) {
        for (let x = cellX; x < endX; x += 1) {
          const index = (y * image.width + x) * 4
          sums[0] += original[index]
          sums[1] += original[index + 1]
          sums[2] += original[index + 2]
          sums[3] += original[index + 3]
          count += 1
        }
      }
      const average = sums.map((sum) => Math.round(sum / count))
      for (let y = cellY; y < endY; y += 1) {
        for (let x = cellX; x < endX; x += 1) {
          writePixel(image.data, (y * image.width + x) * 4, average)
        }
      }
    }
  }
}

function blurPass(regionData: Uint8ClampedArray, width: number, height: number, radius: number): Uint8ClampedArray {
  const horizontal = new Uint8ClampedArray(regionData.length)
  const output = new Uint8ClampedArray(regionData.length)

  for (let y = 0; y < height; y += 1) {
    for (let channel = 0; channel < 4; channel += 1) {
      const prefix = new Array<number>(width + 1).fill(0)
      for (let x = 0; x < width; x += 1) {
        prefix[x + 1] = prefix[x] + regionData[(y * width + x) * 4 + channel]
      }
      for (let x = 0; x < width; x += 1) {
        const left = Math.max(0, x - radius)
        const right = Math.min(width, x + radius + 1)
        horizontal[(y * width + x) * 4 + channel] = Math.round(
          (prefix[right] - prefix[left]) / (right - left)
        )
      }
    }
  }

  for (let x = 0; x < width; x += 1) {
    for (let channel = 0; channel < 4; channel += 1) {
      const prefix = new Array<number>(height + 1).fill(0)
      for (let y = 0; y < height; y += 1) {
        prefix[y + 1] = prefix[y] + horizontal[(y * width + x) * 4 + channel]
      }
      for (let y = 0; y < height; y += 1) {
        const top = Math.max(0, y - radius)
        const bottom = Math.min(height, y + radius + 1)
        output[(y * width + x) * 4 + channel] = Math.round(
          (prefix[bottom] - prefix[top]) / (bottom - top)
        )
      }
    }
  }

  return output
}

export function solidRegion(image: ImageDataLike, box: Box): void {
  const region = regionFor(image, box)
  for (let y = region.y0; y < region.y1; y += 1) {
    for (let x = region.x0; x < region.x1; x += 1) {
      writePixel(image.data, (y * image.width + x) * 4, [11, 11, 15, 255])
    }
  }
}

export function pixelateRegion(image: ImageDataLike, box: Box): void {
  pixelateWithCellSize(image, box, Math.max(8, Math.round(box.height / 2)))
}

export function blurRegion(image: ImageDataLike, box: Box): void {
  const cellSize = Math.max(6, Math.round(box.height / 3))
  pixelateWithCellSize(image, box, cellSize)
  const region = regionFor(image, box)
  if (region.width === 0 || region.height === 0) return

  let regionData: Uint8ClampedArray = new Uint8ClampedArray(region.width * region.height * 4)
  for (let y = 0; y < region.height; y += 1) {
    for (let x = 0; x < region.width; x += 1) {
      const sourceIndex = ((region.y0 + y) * image.width + region.x0 + x) * 4
      const targetIndex = (y * region.width + x) * 4
      regionData[targetIndex] = image.data[sourceIndex]
      regionData[targetIndex + 1] = image.data[sourceIndex + 1]
      regionData[targetIndex + 2] = image.data[sourceIndex + 2]
      regionData[targetIndex + 3] = image.data[sourceIndex + 3]
    }
  }

  for (let pass = 0; pass < 3; pass += 1) {
    regionData = blurPass(regionData, region.width, region.height, cellSize)
  }

  for (let y = 0; y < region.height; y += 1) {
    for (let x = 0; x < region.width; x += 1) {
      const targetIndex = ((region.y0 + y) * image.width + region.x0 + x) * 4
      const sourceIndex = (y * region.width + x) * 4
      image.data[targetIndex] = regionData[sourceIndex]
      image.data[targetIndex + 1] = regionData[sourceIndex + 1]
      image.data[targetIndex + 2] = regionData[sourceIndex + 2]
      image.data[targetIndex + 3] = regionData[sourceIndex + 3]
    }
  }
}
