import { useState } from 'react'
import { App, Button, Input, Upload } from 'antd'
import { ImagePlus, X } from 'lucide-react'
import { api } from '../api'
import { photo } from '../utils'

// Form control for a list of images: upload files (saved by the backend) or paste a link / Unsplash photo id.
// `max` 1 makes it a single-image picker; value is then a string instead of an array.
export default function ImageList({ value, onChange, max = 10, accept = 'image/jpeg,image/png,image/webp' }) {
  const { message } = App.useApp()
  const single = max === 1
  const list = single ? (value ? [value] : []) : value || []
  const [link, setLink] = useState('')
  const [uploading, setUploading] = useState(false)
  const set = (next) => onChange?.(single ? next[0] || '' : next)

  const add = (urls) => set([...list, ...urls].slice(0, max))

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {list.map((img, i) => (
          <div key={`${img}-${i}`} className="group relative h-20 w-20 overflow-hidden rounded-lg ring-1 ring-line">
            {/\.mp4($|\?)/i.test(img) ? (
              <video src={img} className="h-full w-full object-cover" muted />
            ) : (
              <img src={photo(img, 200)} alt="" className="h-full w-full object-cover" />
            )}
            {i === 0 && !single && <span className="absolute left-1 top-1 rounded bg-ink/80 px-1 text-[10px] font-bold text-gold-light">Main</span>}
            <button type="button" aria-label="Remove image" onClick={() => set(list.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-white/90 text-red-600 opacity-0 shadow group-hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        ))}
        {list.length < max && (
          <Upload
            accept={accept}
            multiple={!single}
            showUploadList={false}
            beforeUpload={(file, files) => {
              // Upload the whole selection once, when antd hands us the last file
              if (file !== files[files.length - 1]) return false
              setUploading(true)
              api.upload(files.slice(0, max - list.length)).then((res) => {
                setUploading(false)
                if (!res.ok) return message.error(res.message)
                add(res.urls)
              })
              return false
            }}
          >
            <button type="button" className="grid h-20 w-20 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-gold/60 text-primary hover:bg-primary-50">
              {uploading ? <span className="text-xs">Uploading...</span> : <ImagePlus size={22} />}
            </button>
          </Upload>
        )}
      </div>
      {list.length < max && (
        <Input
          className="!mt-2"
          size="small"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Or paste an image link / Unsplash id and press Enter"
          onPressEnter={(e) => {
            e.preventDefault()
            if (link.trim()) add([link.trim()])
            setLink('')
          }}
          suffix={<Button size="small" type="link" onClick={() => { if (link.trim()) add([link.trim()]); setLink('') }}>Add</Button>}
        />
      )}
    </div>
  )
}
