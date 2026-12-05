import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat, type ImageRef, type ImageResult } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { fitWithin } from '@/lib/image-size'
import type { PickResult, PickedImage, PreparedImage } from './types'
import type { Media } from './repos/types'

export const MAX_SIDE = 1600
export const JPEG_QUALITY = 0.8

function toPicked(assets: ImagePicker.ImagePickerAsset[]): PickedImage[] {
  return assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }))
}

export function createExpoMedia(): Media {
  return {
    async takePhoto(): Promise<PickResult> {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) return { status: 'denied' }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false })
      if (res.canceled || res.assets.length === 0) return { status: 'cancelled' }
      return { status: 'ok', images: toPicked(res.assets) }
    },
    async pickImages(max): Promise<PickResult> {
      // PHPicker (iOS 11+) работает без разрешения на библиотеку: разрешение не запрашиваем.
      let res: ImagePicker.ImagePickerResult
      try {
        res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max, quality: 1, exif: false })
      } catch (e) {
        if (e instanceof Error && /permission/i.test(e.message)) return { status: 'denied' }
        throw e
      }
      if (res.canceled || res.assets.length === 0) return { status: 'cancelled' }
      return { status: 'ok', images: toPicked(res.assets.slice(0, max)) }
    },
    async prepare(image): Promise<PreparedImage> {
      const target = fitWithin(image.width, image.height, MAX_SIDE)
      const ctx = ImageManipulator.manipulate(image.uri)
      let rendered: ImageRef | null = null
      let saved: ImageResult
      try {
        // Передаём только длинную сторону: у фото с EXIF-поворотом width/height picker'а могут быть перепутаны.
        if (target.width !== image.width || target.height !== image.height) ctx.resize(image.width >= image.height ? { width: target.width } : { height: target.height })
        rendered = await ctx.renderAsync()
        saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG })
      } finally {
        rendered?.release?.()
        ctx.release?.()
      }
      const bytes = new Uint8Array(await new File(saved.uri).arrayBuffer())
      return { bytes, width: saved.width, height: saved.height, contentType: 'image/jpeg' }
    },
  }
}
