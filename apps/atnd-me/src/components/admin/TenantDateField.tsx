'use client'

/**
 * Day picker for a calendar date that means a day at the tenant (timeslot
 * `date`). Generated timeslots store midnight at the tenant; without this field
 * an admin west of the tenant sees the previous day in the picker.
 *
 * A picked day is stored as midnight that day at the tenant, matching generation.
 *
 * On create, `?date=DD-MM-YYYY` (from the timeslot list "Create New" link) seeds
 * this field to the day the admin was viewing on the list calendar.
 */
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  DatePicker,
  FieldDescription,
  FieldError,
  FieldLabel,
  ShimmerEffect,
  fieldBaseClass,
  useDocumentInfo,
  useField,
} from '@payloadcms/ui'
import { mergeFieldStyles } from '@payloadcms/ui/shared'
import type { ConditionalDateProps, DateFieldClientComponent } from 'payload'

import {
  parsePrefillCalendarDay,
  pickedDateToTenantDate,
  tenantDateToPickerDate,
} from '@/utilities/tenantTimePicker'

import { useTenantTimeZone } from './useTenantTimeZone'

const baseClass = 'date-time-field'

export const TenantDateField: DateFieldClientComponent = (props) => {
  const { field, path: pathFromProps, readOnly } = props
  const { admin, label, localized, required } = field

  const { id } = useDocumentInfo()
  const searchParams = useSearchParams()
  const seededFromQuery = useRef(false)

  const { disabled, path, setValue, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
  })

  const tenantTimeZone = useTenantTimeZone()
  const timeZone = tenantTimeZone.state === 'ready' ? tenantTimeZone.timeZone : null
  const locked = Boolean(readOnly || disabled || !timeZone)

  useEffect(() => {
    if (seededFromQuery.current || id || !timeZone) return
    const picked = parsePrefillCalendarDay(searchParams.get('date'))
    if (!picked) return
    seededFromQuery.current = true
    setValue(pickedDateToTenantDate(picked, timeZone), true)
  }, [id, timeZone, searchParams, setValue])

  const onChange = (picked: Date | null) => {
    if (locked || !timeZone) return
    setValue(picked ? pickedDateToTenantDate(picked, timeZone) : null)
  }

  const notice =
    tenantTimeZone.state === 'no-tenant'
      ? 'Select a tenant to set this date.'
      : tenantTimeZone.state === 'failed'
        ? "This tenant's time zone could not be loaded, so the date cannot be shown or changed. Reload the page to try again."
        : undefined

  return (
    <div
      className={[
        fieldBaseClass,
        baseClass,
        admin?.className,
        showError && `${baseClass}--has-error`,
        locked && 'read-only',
      ]
        .filter(Boolean)
        .join(' ')}
      style={mergeFieldStyles(field)}
    >
      <FieldLabel label={label} localized={localized} path={path} required={required} />
      <div className={`${fieldBaseClass}__wrap`} id={`field-${path.replace(/\./g, '__')}`}>
        <FieldError path={path} showError={showError} />
        {tenantTimeZone.state === 'loading' ? (
          <ShimmerEffect height={50} />
        ) : (
          <DatePicker
            {...(admin?.date as ConditionalDateProps | undefined)}
            onChange={onChange}
            readOnly={locked}
            value={(timeZone && tenantDateToPickerDate(value, timeZone)) || undefined}
          />
        )}
      </div>
      <FieldDescription description={notice ?? admin?.description} path={path} />
    </div>
  )
}

export default TenantDateField
