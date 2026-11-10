import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMemoryRecommendation } from '../../hooks/useMemoryRecommendation'
import { useStartWorkload } from '../../hooks/useStartWorkload'
import { useWorkloadLimits } from '../../hooks/useWorkloadLimits'
import { evaluatePlanFeasibility } from '../../lib/evaluatePlanFeasibility'
import type { PlanFeasibility } from '../../lib/evaluatePlanFeasibility'
import { formFieldDescribedBy } from '../../lib/formFieldIds'
import { formatDateTime } from '../../lib/formatWorkload'
import { memoryRecommendationQuery, memoryWarning } from '../../lib/memoryWarning'
import { parseDanishLocal } from '../../lib/danishTime'
import { Button } from '../atoms/Button'
import { Input } from '../atoms/Input'
import { Select } from '../atoms/Select'
import { DockerImagePicker } from './DockerImagePicker'
import { ExecutionPlanPanel } from './ExecutionPlanPanel'
import { FormField } from '../molecules/FormField'
import { Modal } from '../molecules/Modal'
import {
  EMPTY_WORKLOAD_FORM_VALUES,
  MIN_RAM_MB,
  MIN_VCPU,
  incompleteFormHint,
  isWorkloadFormValid,
  ramRangeHint,
  toCreateWorkloadRequest,
  toResourceLimits,
  vCpuRangeHint,
  validateWorkloadForm,
} from '../../lib/validateWorkloadForm'
import type { WorkloadFormValues } from '../../lib/validateWorkloadForm'
import type { CreateWorkloadResponse } from '../../types/api'
import type { ExecutionPlan } from '../../types/executionPlan'
import { DEFAULT_OUTPUT_PATH, VIDEO_RESOLUTION_PRESETS, videoResolutionValue } from '../../types/workload'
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

/** Says why Estimate is disabled while the form is incomplete. */
const ESTIMATE_HINT_ID = 'workload-estimate-hint'

const RESOLUTION_HINT = 'Estimates compare with earlier renders at the same resolution.'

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
 * 1. **form** - fields are checked while typing: a filled-in field that breaks its rule shows why,
 *    and "Estimate" stays disabled until every field marked * (with the selected type's size fields)
 *    is filled in and nothing is wrong. The vCPU and RAM limits come from GET /api/workloads/limits
 *    and a warning says when the RAM is below what comparable runs used.
 *    "Estimate" calls `onEstimate`, which returns the plan without creating anything, so Edit and
 *    Cancel leave no workload behind.
 * 2. **review** - the plan (runtime, cost, windows), or why it has no estimate. If it can't cover the
 *    runtime before the deadline, a warning and a suggested deadline are shown, and "Confirm & start"
 *    first asks in a dialog whether to start anyway. "Edit" returns to the filled-in form.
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
  const [phase, setPhase] = useState<'form' | 'review' | 'started'>('form')
  /** The request the reviewed plan was estimated from; "Confirm & start" creates exactly this. */
  const [estimatedRequest, setEstimatedRequest] = useState<CreateWorkloadRequest | null>(null)
  const [createdWorkload, setCreatedWorkload] = useState<Workload | null>(null)
  /** Errors from an earlier confirm attempt stay hidden after a new estimate. */
  const [hasConfirmed, setHasConfirmed] = useState(false)
  const [plan, setPlan] = useState<ExecutionPlan | null>(null)
  /** Computed once when the plan arrives, from the submitted deadline. */
  const [feasibility, setFeasibility] = useState<PlanFeasibility | null>(null)
  const [isConfirmingMissedDeadline, setIsConfirmingMissedDeadline] = useState(false)
  const { start, status: startStatus, error: startError } = useStartWorkload()
  const limits = toResourceLimits(useWorkloadLimits().limits)
  const errors = validateWorkloadForm(values, limits)
  const incompleteHint = incompleteFormHint(values)
  const canEstimate = incompleteHint === null && isWorkloadFormValid(errors)
  const recommendation = useMemoryRecommendation(memoryRecommendationQuery(values, errors))
  const ramWarning = memoryWarning(recommendation, values, errors, limits)
  const vCpuHint = vCpuRangeHint(limits)
  const ramHint = ramRangeHint(limits)

  function updateField<K extends keyof WorkloadFormValues>(field: K, value: WorkloadFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEstimate) {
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

  async function handleStartAnyway() {
    setIsConfirmingMissedDeadline(false)
    await handleConfirm()
  }

  if (phase === 'review' && estimatedRequest && plan && feasibility) {
    return (
      <div className="workload-estimate-review">
        <p className="modal-subtitle">
          Review the plan for <strong>{estimatedRequest.name}</strong>, then confirm to schedule it.
        </p>
        <ExecutionPlanPanel executionPlan={plan} workloadType={estimatedRequest.workloadType} />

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
            onClick={feasibility.isFeasible ? handleConfirm : () => setIsConfirmingMissedDeadline(true)}
            isLoading={isCreating || startStatus === 'pending'}
          >
            Confirm &amp; start
          </Button>
        </div>

        {isConfirmingMissedDeadline ? (
          <Modal title="Deadline will not be met" onClose={() => setIsConfirmingMissedDeadline(false)}>
            <p>
              <strong>{estimatedRequest.name}</strong> will not finish before its deadline. The plan covers only{' '}
              {Math.round(feasibility.coveredMinutes)} of the {plan.estimatedRuntimeMinutes} minutes it is estimated to
              run; after its last planned window it keeps running until it finishes.
            </p>
            {feasibility.suggestedEarliestDeadline ? (
              <p>
                A deadline no earlier than{' '}
                <strong>{formatDateTime(feasibility.suggestedEarliestDeadline.toISOString())}</strong> would leave
                enough time.
              </p>
            ) : null}
            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setIsConfirmingMissedDeadline(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={handleStartAnyway}>
                Start anyway
              </Button>
            </div>
          </Modal>
        ) : null}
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
          <strong>{createdWorkload.name}</strong> has started -{' '}
          {plan?.estimatedRuntimeMinutes === null
            ? 'it runs straight away, without pauses.'
            : "it's now scheduled to run in the window(s) shown above."}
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
        <FormField label="Workload name" htmlFor="workload-name" required>
          <Input
            id="workload-name"
            placeholder="e.g. ml-training-run-01"
            aria-required
            value={values.name}
            onChange={(event) => updateField('name', event.target.value)}
          />
        </FormField>

        <FormField label="Docker image" htmlFor="workload-docker-image" required>
          <DockerImagePicker
            id="workload-docker-image"
            required
            value={values.dockerImage}
            onChange={(value) => updateField('dockerImage', value)}
          />
        </FormField>

        <FormField label="vCPU" htmlFor="workload-vcpu" required hint={vCpuHint} error={errors.vCpu}>
          <Input
            id="workload-vcpu"
            type="number"
            inputMode="numeric"
            placeholder="1"
            min={MIN_VCPU}
            max={limits.maxVCpu ?? undefined}
            step={1}
            aria-required
            aria-describedby={formFieldDescribedBy('workload-vcpu', { hint: vCpuHint, error: errors.vCpu })}
            hasError={Boolean(errors.vCpu)}
            value={values.vCpu}
            onChange={(event) => updateField('vCpu', event.target.value)}
          />
        </FormField>

        <FormField
          label="RAM (MB)"
          htmlFor="workload-ram"
          required
          hint={ramHint}
          error={errors.ramMb}
          warning={ramWarning}
        >
          <Input
            id="workload-ram"
            type="number"
            placeholder="512"
            min={MIN_RAM_MB}
            max={limits.maxRamMb}
            step={1}
            aria-required
            aria-describedby={formFieldDescribedBy('workload-ram', {
              hint: ramHint,
              error: errors.ramMb,
              warning: ramWarning,
            })}
            hasError={Boolean(errors.ramMb)}
            value={values.ramMb}
            onChange={(event) => updateField('ramMb', event.target.value)}
          />
        </FormField>

        <FormField label="Workload type" htmlFor="workload-type" required>
          <Select
            id="workload-type"
            aria-required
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

        <FormField label="Deadline (Danish time)" htmlFor="workload-deadline" required error={errors.deadlineLocal}>
          <Input
            id="workload-deadline"
            type="datetime-local"
            aria-required
            aria-describedby={formFieldDescribedBy('workload-deadline', { error: errors.deadlineLocal })}
            hasError={Boolean(errors.deadlineLocal)}
            value={values.deadlineLocal}
            onChange={(event) => updateField('deadlineLocal', event.target.value)}
          />
        </FormField>

        {values.workloadType === 'ai-training' ? (
          <fieldset>
            <legend>AI Training parameters</legend>
            <FormField label="Epochs" htmlFor="workload-epochs" required error={errors.epochs}>
              <Input
                id="workload-epochs"
                type="number"
                min={1}
                aria-required
                aria-describedby={formFieldDescribedBy('workload-epochs', { error: errors.epochs })}
                hasError={Boolean(errors.epochs)}
                value={values.epochs}
                onChange={(event) => updateField('epochs', event.target.value)}
              />
            </FormField>
            <FormField
              label="Data size (samples)"
              htmlFor="workload-dataset-size"
              required
              error={errors.datasetSizeSamples}
            >
              <Input
                id="workload-dataset-size"
                type="number"
                min={1}
                aria-required
                aria-describedby={formFieldDescribedBy('workload-dataset-size', {
                  error: errors.datasetSizeSamples,
                })}
                hasError={Boolean(errors.datasetSizeSamples)}
                value={values.datasetSizeSamples}
                onChange={(event) => updateField('datasetSizeSamples', event.target.value)}
              />
            </FormField>
          </fieldset>
        ) : null}

        {values.workloadType === 'video-rendering' ? (
          <fieldset>
            <legend>Video Rendering parameters</legend>
            <FormField
              label="Length (seconds)"
              htmlFor="workload-duration"
              required
              error={errors.durationSeconds}
            >
              <Input
                id="workload-duration"
                type="number"
                min={1}
                aria-required
                aria-describedby={formFieldDescribedBy('workload-duration', { error: errors.durationSeconds })}
                hasError={Boolean(errors.durationSeconds)}
                value={values.durationSeconds}
                onChange={(event) => updateField('durationSeconds', event.target.value)}
              />
            </FormField>
            <FormField label="Framerate (fps)" htmlFor="workload-frame-rate" required error={errors.frameRate}>
              <Input
                id="workload-frame-rate"
                type="number"
                min={1}
                aria-required
                aria-describedby={formFieldDescribedBy('workload-frame-rate', { error: errors.frameRate })}
                hasError={Boolean(errors.frameRate)}
                value={values.frameRate}
                onChange={(event) => updateField('frameRate', event.target.value)}
              />
            </FormField>
            <FormField label="Resolution" htmlFor="workload-resolution" required hint={RESOLUTION_HINT}>
              <Select
                id="workload-resolution"
                aria-required
                aria-describedby={formFieldDescribedBy('workload-resolution', { hint: RESOLUTION_HINT })}
                value={values.resolution}
                onChange={(event) => updateField('resolution', event.target.value)}
              >
                <option value="" disabled>
                  Select resolution...
                </option>
                {VIDEO_RESOLUTION_PRESETS.map((preset) => (
                  <option key={preset.label} value={videoResolutionValue(preset)}>
                    {preset.label} ({preset.width}×{preset.height})
                  </option>
                ))}
              </Select>
            </FormField>
          </fieldset>
        ) : null}

        <FormField label="Output path (optional)" htmlFor="workload-output-path" error={errors.outputPath}>
          <Input
            id="workload-output-path"
            placeholder={DEFAULT_OUTPUT_PATH}
            aria-describedby={formFieldDescribedBy('workload-output-path', { error: errors.outputPath })}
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

        {incompleteHint ? (
          <p id={ESTIMATE_HINT_ID} className="workload-form-estimate-hint">
            {incompleteHint}
          </p>
        ) : null}

        <div className="modal-footer">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isEstimating}
            disabled={isEstimating || !canEstimate}
            aria-describedby={incompleteHint ? ESTIMATE_HINT_ID : undefined}
          >
            Estimate
          </Button>
        </div>
      </form>
    </>
  )
}
