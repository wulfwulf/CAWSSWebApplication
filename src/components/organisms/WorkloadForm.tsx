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
import type { CreateWorkloadRequest, Workload } from '../../types/workload'

interface WorkloadFormProps {
  /** Runs Estimator+Scheduler and persists the workload (POST /api/workloads is the only
   * endpoint that produces a plan - there's no preview-only call, see the phase docs below). */
  onEstimate: (request: CreateWorkloadRequest) => Promise<CreateWorkloadResponse | null>
  /** Called once the reviewed plan has been confirmed and the workload actually started. */
  onDone: (workload: Workload) => void
  onCancel: () => void
  isEstimating?: boolean
  estimateError?: string | null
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
 * US 2.1-2.4/3.1-3.3, reworked 23/09/2026 (feedback: a plain "Create" button that silently
 * scheduled the workload gave no chance to review the plan first, and a separate later
 * "Start workload" step made the create/start relationship confusing). Now a three-phase flow in
 * one modal:
 *
 * 1. **form** - the fields, as before. Its submit button is labelled "Estimate", not "Create": it
 *    calls `onEstimate`, i.e. POST /api/workloads, which is also the only way to get a plan back
 *    (contracts.md: "runs Estimator+Scheduler synchronously" - there's no separate preview endpoint).
 *    That means the workload IS persisted at this point, in "created" status - see the note above
 *    the "Edit" button below for what that implies.
 * 2. **review** - the returned plan (runtime, cost, windows), with an explicit warning and a
 *    suggested earliest deadline when the plan can't actually cover the full estimated runtime
 *    before the deadline chosen in step 1 (see `lib/evaluatePlanFeasibility.ts`) - "Confirm &
 *    start" is disabled in that case. "Edit" goes back to the form with every field still filled in.
 * 3. **started** - shown after "Confirm & start" succeeds (POST /api/workloads/{id}/start),
 *    instead of just closing the modal - same reasoning as WorkloadDetailPanel's confirm dialog:
 *    a silent close leaves room to wonder whether it actually worked.
 */
export function WorkloadForm({ onEstimate, onDone, onCancel, isEstimating = false, estimateError }: WorkloadFormProps) {
  const [values, setValues] = useState<WorkloadFormValues>(EMPTY_WORKLOAD_FORM_VALUES)
  const [errors, setErrors] = useState<WorkloadFormErrors>({})
  const [phase, setPhase] = useState<'form' | 'review' | 'started'>('form')
  const [createdWorkload, setCreatedWorkload] = useState<Workload | null>(null)
  const [plan, setPlan] = useState<ExecutionPlan | null>(null)
  /** Computed once, the moment the plan comes back, from the deadline actually submitted - never
   * from Date.now(), which drifts and can produce a "suggested" deadline earlier than the one just
   * rejected (see evaluatePlanFeasibility.ts's doc comment for the exact bug this replaced). */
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
    const result = await onEstimate(toCreateWorkloadRequest(values))
    if (result) {
      setCreatedWorkload(result.workload)
      setPlan(result.executionPlan)
      setFeasibility(evaluatePlanFeasibility(result.executionPlan, parseDanishLocal(values.deadlineLocal)))
      setPhase('review')
    }
  }

  async function handleConfirm() {
    if (!createdWorkload) return
    const result = await start(createdWorkload.id)
    if (result) {
      setPhase('started')
    }
  }

  if (phase === 'review' && createdWorkload && plan && feasibility) {
    return (
      <div className="workload-estimate-review">
        <p className="modal-subtitle">
          Review the plan for <strong>{createdWorkload.name}</strong>, then confirm to schedule it.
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
        {startError ? (
          <p className="field-error" role="alert">
            {startError}
          </p>
        ) : null}

        <div className="modal-footer">
          <Button type="button" variant="secondary" onClick={() => setPhase('form')}>
            Edit
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            isLoading={startStatus === 'starting'}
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
          </fieldset>
        ) : null}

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
