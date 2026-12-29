export function detectEmbeddedMetadata(type: string, buffer: ArrayBuffer): string[] {
  const bytes = new Uint8Array(buffer)
  const text = new TextDecoder('latin1').decode(bytes)
  const found: string[] = []
  if (type === 'image/jpeg' || bytes[0] === 0xff && bytes[1] === 0xd8) {
    if (text.includes('Exif\u0000\u0000')) found.push('EXIF')
    if (text.includes('http://ns.adobe.com/xap/1.0/')) found.push('XMP')
    if (text.includes('Photoshop 3.0')) found.push('IPTC / Photoshop')
    if (bytes.some((value, index) => value === 0xff && bytes[index + 1] === 0xfe)) found.push('JPEG comment')
  } else if (type === 'image/png' || bytes[0] === 0x89 && bytes[1] === 0x50) {
    if (text.includes('eXIf')) found.push('EXIF')
    if (text.includes('tEXt') || text.includes('iTXt')) found.push('PNG text')
    if (text.includes('iCCP')) found.push('ICC color profile')
  } else if (type === 'image/webp' || text.startsWith('RIFF')) {
    if (text.includes('EXIF')) found.push('EXIF')
    if (text.includes('XMP')) found.push('XMP')
    if (text.includes('ICCP')) found.push('ICC color profile')
  }
  return [...new Set(found)]
}
