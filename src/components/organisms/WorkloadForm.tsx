import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStartWorkload } from '../../hooks/useStartWorkload'
import { evaluatePlanFeasibility } from '../../lib/evaluatePlanFeasibility'
import type { PlanFeasibility } from '../../lib/evaluatePlanFeasibility'
import { formatDateTime } from '../../lib/formatWorkload'
import { parseDanishLocal } from '../../lib/danishTime'
import { Button } from '../atoms/Button'
import { Input } from '../atoms/Input'
import { Select } from '../atoms/Select'
import { DockerImagePicker } from './DockerImagePicker'
import { ExecutionPlanPanel } from './ExecutionPlanPanel'
import { FormField } from '../molecules/FormField'
import {
  EMPTY_WORKLOAD_FORM_VALUES,
  isWorkloadFormValid,
  toCreateWorkloadRequest,
  validateWorkloadForm,
} from '../../lib/validateWorkloadForm'
import type { WorkloadFormErrors, WorkloadFormValues } from '../../lib/validateWorkloadForm'
import type { CreateWorkloadResponse } from '../../types/api'
import type { ExecutionPlan } from '../../types/executionPlan'
import { DEFAULT_OUTPUT_PATH, DEFAULT_VIDEO_RESOLUTION, VIDEO_RESOLUTION_PRESETS, videoResolutionValue } from '../../types/workload'
import type { CreateWorkloadRequest, Workload } from '../../types/workload'

interface WorkloadFormProps {
  /** Returns the plan the workload would get, without creating it (POST /api/workloads/estimate). */
  onEstimate: (request: CreateWorkloadRequest) => Promise<ExecutionPlan | null>
  /** Creates the workload (POST /api/workloads); only called on "Confirm & start". */
  onCreate: (request: CreateWorkloadRequest) => Promise<CreateWorkloadResponse | null>
  /** Called once the reviewed plan has been confirmed and the workload actually started. */
  onDone: (workload: Workload) => void
  onCancel: () => void
  isEstimating?: boolean
  estimateError?: string | null
  isCreating?: boolean
  createError?: string | null
}

function CheckIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m8.5 12.5 2.5 2.5 5-5" />
    </svg>
  )
}

/**
 * US 2.1-2.4/3.1-3.3: three-phase flow in one modal.
 *
 * 1. **form** - "Estimate" calls `onEstimate`, which returns the plan without creating anything, so
 *    Edit and Cancel leave no workload behind.
 * 2. **review** - the plan (runtime, cost, windows). If it can't cover the runtime before the deadline,
 *    a warning and a suggested deadline are shown and "Confirm & start" is disabled. "Edit" returns
 *    to the filled-in form.
 * 3. **started** - "Confirm & start" creates the workload (`onCreate`), then starts it
 *    (POST /api/workloads/{id}/start). If starting fails, a retry only starts the created workload.
 */
export function WorkloadForm({
  onEstimate,
  onCreate,
  onDone,
  onCancel,
  isEstimating = false,
  estimateError,
  isCreating = false,
  createError,
}: WorkloadFormProps) {
  const [values, setValues] = useState<WorkloadFormValues>(EMPTY_WORKLOAD_FORM_VALUES)
  const [errors, setErrors] = useState<WorkloadFormErrors>({})
  const [phase, setPhase] = useState<'form' | 'review' | 'started'>('form')
  /** The request the reviewed plan was estimated from; "Confirm & start" creates exactly this. */
  const [estimatedRequest, setEstimatedRequest] = useState<CreateWorkloadRequest | null>(null)
  const [createdWorkload, setCreatedWorkload] = useState<Workload | null>(null)
  /** Errors from an earlier confirm attempt stay hidden after a new estimate. */
  const [hasConfirmed, setHasConfirmed] = useState(false)
  const [plan, setPlan] = useState<ExecutionPlan | null>(null)
  /** Computed once when the plan arrives, from the submitted deadline. */
  const [feasibility, setFeasibility] = useState<PlanFeasibility | null>(null)
  const { start, status: startStatus, error: startError } = useStartWorkload()

  function updateField<K extends keyof WorkloadFormValues>(field: K, value: WorkloadFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateWorkloadForm(values)
    setErrors(nextErrors)
    if (!isWorkloadFormValid(nextErrors)) {
      return
    }
    const request = toCreateWorkloadRequest(values)
    const estimatedPlan = await onEstimate(request)
    if (estimatedPlan) {
      setEstimatedRequest(request)
      setCreatedWorkload(null)
      setHasConfirmed(false)
      setPlan(estimatedPlan)
      setFeasibility(evaluatePlanFeasibility(estimatedPlan, parseDanishLocal(values.deadlineLocal)))
      setPhase('review')
    }
  }

  async function handleConfirm() {
    if (!estimatedRequest) return
    setHasConfirmed(true)
    const workload = createdWorkload ?? (await onCreate(estimatedRequest))?.workload
    if (!workload) return
    setCreatedWorkload(workload)
    const result = await start(workload.id)
    if (result) {
      setPhase('started')
    }
  }

  if (phase === 'review' && estimatedRequest && plan && feasibility) {
    return (
      <div className="workload-estimate-review">
        <p className="modal-subtitle">
          Review the plan for <strong>{estimatedRequest.name}</strong>, then confirm to schedule it.
        </p>
        <ExecutionPlanPanel executionPlan={plan} />

        {!feasibility.isFeasible ? (
          <p className="field-error" role="alert">
            This deadline doesn't leave enough time to finish - only {Math.round(feasibility.coveredMinutes)} of
            the {plan.estimatedRuntimeMinutes} minutes needed could be scheduled before it.
            {feasibility.suggestedEarliestDeadline ? (
              <>
                {' '}
                Try a deadline no earlier than{' '}
                <strong>{formatDateTime(feasibility.suggestedEarliestDeadline.toISOString())}</strong>.
              </>
            ) : null}
          </p>
        ) : null}
        {hasConfirmed && (createError ?? startError) ? (
          <p className="field-error" role="alert">
            {createError ?? startError}
          </p>
        ) : null}

        <div className="modal-footer">
          <Button type="button" variant="secondary" onClick={() => setPhase('form')}>
            Edit
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            isLoading={isCreating || startStatus === 'starting'}
            disabled={!feasibility.isFeasible}
          >
            Confirm &amp; start
          </Button>
        </div>
      </div>
    )
  }

  if (phase === 'started' && createdWorkload) {
    return (
      <div className="start-confirm-success">
        <span className="start-confirm-success-icon" aria-hidden="true">
          <CheckIcon />
        </span>
        <p>
          <strong>{createdWorkload.name}</strong> has started - it's now scheduled to run in the window(s) shown
          above.
        </p>
        <div className="modal-footer">
          <Button onClick={() => onDone(createdWorkload)}>Done</Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <p className="modal-subtitle">Schedule a containerized job for execution</p>
      <form className="workload-form" onSubmit={handleSubmit} noValidate>
        <FormField label="Workload name" htmlFor="workload-name" error={errors.name}>
          <Input
            id="workload-name"
            placeholder="e.g. ml-training-run-01"
            hasError={Boolean(errors.name)}
            value={values.name}
            onChange={(event) => updateField('name', event.target.value)}
          />
        </FormField>

        <FormField label="Docker image" htmlFor="workload-docker-image" error={errors.dockerImage}>
          <DockerImagePicker
            id="workload-docker-image"
            hasError={Boolean(errors.dockerImage)}
            value={values.dockerImage}
            onChange={(value) => updateField('dockerImage', value)}
          />
        </FormField>

        <FormField label="CPU cores" htmlFor="workload-vcpu" error={errors.vCpu}>
          <Input
            id="workload-vcpu"
            type="number"
            placeholder="1"
            min={1}
            step={1}
            hasError={Boolean(errors.vCpu)}
            value={values.vCpu}
            onChange={(event) => updateField('vCpu', event.target.value)}
          />
        </FormField>

        <FormField label="RAM (MB)" htmlFor="workload-ram" error={errors.ramMb}>
          <Input
            id="workload-ram"
            type="number"
            placeholder="512"
            min={64}
            step={64}
            hasError={Boolean(errors.ramMb)}
            value={values.ramMb}
            onChange={(event) => updateField('ramMb', event.target.value)}
          />
        </FormField>

        <FormField label="Workload type" htmlFor="workload-type" error={errors.workloadType}>
          <Select
            id="workload-type"
            hasError={Boolean(errors.workloadType)}
            value={values.workloadType}
            onChange={(event) =>
              updateField('workloadType', event.target.value as WorkloadFormValues['workloadType'])
            }
          >
            <option value="">Select type...</option>
            <option value="ai-training">AI Training</option>
            <option value="video-rendering">Video Rendering</option>
          </Select>
        </FormField>

        <FormField label="Deadline (Danish time)" htmlFor="workload-deadline" error={errors.deadlineLocal}>
          <Input
            id="workload-deadline"
            type="datetime-local"
            hasError={Boolean(errors.deadlineLocal)}
            value={values.deadlineLocal}
            onChange={(event) => updateField('deadlineLocal', event.target.value)}
          />
        </FormField>

        {values.workloadType === 'ai-training' ? (
          <fieldset>
            <legend>AI Training parameters (optional)</legend>
            <FormField label="Epochs" htmlFor="workload-epochs" error={errors.sizeHintEpochs}>
              <Input
                id="workload-epochs"
                type="number"
                min={1}
                hasError={Boolean(errors.sizeHintEpochs)}
                value={values.sizeHintEpochs}
                onChange={(event) => updateField('sizeHintEpochs', event.target.value)}
              />
            </FormField>
            <FormField
              label="Data size (samples)"
              htmlFor="workload-dataset-size"
              error={errors.sizeHintDatasetSizeSamples}
            >
              <Input
                id="workload-dataset-size"
                type="number"
                min={1}
                hasError={Boolean(errors.sizeHintDatasetSizeSamples)}
                value={values.sizeHintDatasetSizeSamples}
                onChange={(event) => updateField('sizeHintDatasetSizeSamples', event.target.value)}
              />
            </FormField>
          </fieldset>
        ) : null}

        {values.workloadType === 'video-rendering' ? (
          <fieldset>
            <legend>Video Rendering parameters (optional)</legend>
            <FormField
              label="Length (seconds)"
              htmlFor="workload-duration"
              error={errors.sizeHintDurationSeconds}
            >
              <Input
                id="workload-duration"
                type="number"
                min={1}
                hasError={Boolean(errors.sizeHintDurationSeconds)}
                value={values.sizeHintDurationSeconds}
                onChange={(event) => updateField('sizeHintDurationSeconds', event.target.value)}
              />
            </FormField>
            <FormField label="Framerate (fps)" htmlFor="workload-frame-rate" error={errors.sizeHintFrameRate}>
              <Input
                id="workload-frame-rate"
                type="number"
                min={1}
                hasError={Boolean(errors.sizeHintFrameRate)}
                value={values.sizeHintFrameRate}
                onChange={(event) => updateField('sizeHintFrameRate', event.target.value)}
              />
            </FormField>
            <FormField label="Resolution" htmlFor="workload-resolution">
              <Select
                id="workload-resolution"
                value={values.sizeHintResolution}
                onChange={(event) => updateField('sizeHintResolution', event.target.value)}
              >
                <option value="">Not specified</option>
                {VIDEO_RESOLUTION_PRESETS.map((preset) => (
                  <option key={preset.label} value={videoResolutionValue(preset)}>
                    {preset.label} ({preset.width}×{preset.height})
                  </option>
                ))}
              </Select>
            </FormField>
            <p className="workload-form-hint">
              Render time grows with the pixels per frame. If no resolution is chosen, the estimate assumes{' '}
              {DEFAULT_VIDEO_RESOLUTION.width}×{DEFAULT_VIDEO_RESOLUTION.height} ({DEFAULT_VIDEO_RESOLUTION.label}).
            </p>
          </fieldset>
        ) : null}

        <FormField label="Output path (optional)" htmlFor="workload-output-path" error={errors.outputPath}>
          <Input
            id="workload-output-path"
            placeholder={DEFAULT_OUTPUT_PATH}
            hasError={Boolean(errors.outputPath)}
            value={values.outputPath}
            onChange={(event) => updateField('outputPath', event.target.value)}
          />
        </FormField>
        <p className="workload-form-hint">
          The directory your program writes its results to. Everything there can be downloaded afterwards.
        </p>

        <p className="workload-form-cost-note">
          <strong>Cost estimate</strong> will be calculated from a third-party electricity price
          forecast after submission.
        </p>

        {estimateError ? (
          <p className="field-error" role="alert">
            {estimateError}
          </p>
        ) : null}

        <div className="modal-footer">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isEstimating}>
            Estimate
          </Button>
        </div>
      </form>
    </>
  )
}
