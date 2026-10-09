import { useState } from 'react'
import { useRegistryCredentials } from '../hooks/useRegistryCredentials'
import { useRegistryImages } from '../hooks/useRegistryImages'
import { RegistryImageList } from '../components/organisms/RegistryImageList'
import { Button } from '../components/atoms/Button'
import { Modal } from '../components/molecules/Modal'
import { toDockerCliHost, toDockerNamespace } from '../lib/dockerRegistry'

function UploadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  )
}

/**
 * Registry images and push credentials. Available to every authenticated user.
 */
export function ContainerRegistryPage() {
  const { images, status, error, deleteImage, deletingRepository, deleteError } = useRegistryImages()
  const { credential, rotate, status: rotateStatus, error: rotateError } = useRegistryCredentials()
  const [isRegisterModalOpen, setRegisterModalOpen] = useState(false)

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Container Registry</h1>
          <p className="page-subtitle">Manage Docker images available for workload scheduling</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setRegisterModalOpen(true)}>
          <UploadIcon />
          Register Image
        </button>
      </header>

      {isRegisterModalOpen ? (
        <Modal title="Register Image" onClose={() => setRegisterModalOpen(false)}>
          <div className="registry-instructions">
            <p>
              Images aren't uploaded through this page — push them straight to the Docker Registry with
              the Docker CLI, and they'll appear below once the registry notifies us of the push.
            </p>

            {credential ? (
              <div className="registry-credential-box" role="status">
                <p className="registry-instructions-note">
                  <strong>Copy this password now — it won't be shown again.</strong> Generating new
                  credentials replaces it; the old password stops working immediately.
                </p>
                <dl className="registry-credential-fields">
                  <dt>Registry</dt>
                  <dd>
                    <code>{credential.registryUrl}</code>
                  </dd>
                  <dt>Username</dt>
                  <dd>
                    <code>{credential.username}</code>
                  </dd>
                  <dt>Password</dt>
                  <dd>
                    <code>{credential.password}</code>
                  </dd>
                </dl>
              </div>
            ) : (
              <p>
                Generate a registry password for your account, then log in with the Docker CLI before
                pushing.
              </p>
            )}

            <Button
              onClick={rotate}
              isLoading={rotateStatus === 'rotating'}
              variant={credential ? 'secondary' : 'primary'}
            >
              {credential ? 'Generate new credentials' : 'Generate credentials'}
            </Button>
            {rotateError ? (
              <p className="field-error" role="alert">
                {rotateError}
              </p>
            ) : null}

            <ol className="registry-instructions-steps">
              <li>
                <p>Log in once, using the credentials above:</p>
                <pre className="code-block">
                  <code>docker login {credential?.registryUrl ?? '<registry-address>'}</code>
                </pre>
              </li>
              <li>
                <p>
                  Tag your image, using a namespace derived from your username (Docker image
                  references can't contain a URL scheme or the <code>@</code> in an email address):
                </p>
                <pre className="code-block">
                  <code>
                    docker tag &lt;local-image&gt;{' '}
                    {credential ? toDockerCliHost(credential.registryUrl) : 'registry.example.com'}/
                    {credential ? toDockerNamespace(credential.username) : '<your-namespace>'}/&lt;image-name&gt;:&lt;tag&gt;
                  </code>
                </pre>
              </li>
              <li>
                <p>Push it:</p>
                <pre className="code-block">
                  <code>
                    docker push{' '}
                    {credential ? toDockerCliHost(credential.registryUrl) : 'registry.example.com'}/
                    {credential ? toDockerNamespace(credential.username) : '<your-namespace>'}/&lt;image-name&gt;:&lt;tag&gt;
                  </code>
                </pre>
              </li>
            </ol>
          </div>
        </Modal>
      ) : null}

      <p className="monitor-meta-line">
        <strong>Registry endpoint:</strong> {credential?.registryUrl ?? '—'}
      </p>

      <RegistryImageList
        images={images}
        status={status}
        error={error}
        onDelete={(repository) => void deleteImage(repository)}
        deletingRepository={deletingRepository}
        deleteError={deleteError}
      />

      {status === 'success' ? (
        <div className="monitor-summary">
          <span className="monitor-summary-item">
            Total images: <strong>{images.length}</strong>
          </span>
        </div>
      ) : null}
    </section>
  )
}
