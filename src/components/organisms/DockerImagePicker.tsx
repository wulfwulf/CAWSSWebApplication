import { useEffect, useMemo, useRef, useState } from 'react'
import { useRegistryImages } from '../../hooks/useRegistryImages'
import { toDockerCliHost } from '../../lib/dockerRegistry'

interface DockerImagePickerProps {
  id: string
  value: string
  onChange: (value: string) => void
  hasError?: boolean
  /** Sets aria-required; WorkloadForm keeps Estimate disabled while it's empty. */
  required?: boolean
}

/**
 * Registry host prefixed to image options, so the reference matches what `docker push` tagged
 * (`<registry-host>/<repository>:<tag>`). The Execution Controller doesn't pull images itself.
 */
const REGISTRY_HOST = import.meta.env.VITE_DOCKER_REGISTRY_PUBLIC_URL
  ? toDockerCliHost(import.meta.env.VITE_DOCKER_REGISTRY_PUBLIC_URL)
  : ''

function buildOptions(images: { repository: string; tags: string[] }[]): string[] {
  const options: string[] = []
  for (const image of images) {
    for (const tag of image.tags) {
      const reference = `${image.repository}:${tag}`
      options.push(REGISTRY_HOST ? `${REGISTRY_HOST}/${reference}` : reference)
    }
  }
  return options
}

/**
 * Docker image field for WorkloadForm: a text input with suggestions from the registry
 * (GET /api/registry/images). Any value can still be typed.
 */
export function DockerImagePicker({
  id,
  value,
  onChange,
  hasError = false,
  required = false,
}: DockerImagePickerProps) {
  const { images, status, error } = useRegistryImages()
  const [isOpen, setOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)

  const allOptions = useMemo(() => buildOptions(images), [images])
  const query = value.trim().toLowerCase()
  const filteredOptions =
    query === '' ? allOptions : allOptions.filter((option) => option.toLowerCase().includes(query))

  useEffect(() => {
    setHighlightedIndex(0)
  }, [query, isOpen])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function selectOption(option: string) {
    onChange(option)
    setOpen(false)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setHighlightedIndex((index) => (filteredOptions.length === 0 ? 0 : (index + 1) % filteredOptions.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setHighlightedIndex((index) =>
        filteredOptions.length === 0 ? 0 : (index - 1 + filteredOptions.length) % filteredOptions.length,
      )
    } else if (event.key === 'Enter') {
      if (isOpen && filteredOptions[highlightedIndex]) {
        event.preventDefault()
        selectOption(filteredOptions[highlightedIndex])
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const listboxId = `${id}-listbox`
  const activeOptionId =
    isOpen && filteredOptions[highlightedIndex] ? `${id}-option-${highlightedIndex}` : undefined

  return (
    <div className="docker-image-picker" ref={rootRef}>
      <input
        id={id}
        className={['input', hasError ? 'input-error' : ''].join(' ').trim()}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={activeOptionId}
        aria-invalid={hasError}
        aria-required={required}
        autoComplete="off"
        placeholder="Search registry images, or type a reference..."
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
      />

      {isOpen ? (
        <ul id={listboxId} role="listbox" className="docker-image-picker-list">
          {status === 'loading' || status === 'idle' ? (
            <li className="docker-image-picker-hint">Loading registry images...</li>
          ) : status === 'error' ? (
            <li className="docker-image-picker-hint">{error ?? 'Could not load registry images.'}</li>
          ) : filteredOptions.length === 0 ? (
            <li className="docker-image-picker-hint">
              {allOptions.length === 0
                ? 'No images in the registry yet - push one from the Container Registry page.'
                : 'No images match your search.'}
            </li>
          ) : (
            filteredOptions.map((option, index) => (
              <li
                key={option}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === highlightedIndex}
                className={[
                  'docker-image-picker-option',
                  index === highlightedIndex ? 'docker-image-picker-option-active' : '',
                ]
                  .join(' ')
                  .trim()}
                onMouseDown={(event) => {
                  // mousedown (not click) fires before the input's blur/click-outside handler, so
                  // the option is still in the DOM and selectable when the user clicks it.
                  event.preventDefault()
                  selectOption(option)
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
              >
                {option}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
