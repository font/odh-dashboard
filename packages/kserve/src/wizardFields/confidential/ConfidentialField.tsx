import React from 'react';
import { Checkbox, FormGroup, StackItem, TextInput } from '@patternfly/react-core';
import { z } from 'zod';
import type { RecursivePartial } from '@odh-dashboard/foundation';
import type { WizardFormData, WizardField } from '@odh-dashboard/model-serving/types/form-data';
import DashboardHelpTooltip from '@odh-dashboard/ui-core/components/DashboardHelpTooltip';
import { isServingRuntimeKind, isTemplateKind } from '@odh-dashboard/model-serving/shared';
import type { K8sResourceCommon } from '@openshift/dynamic-plugin-sdk-utils';

export type ConfidentialFieldValue = {
  enabled: boolean;
  resourceId: string;
  runtimeClassName: string;
};

// KBS URI format: kbs:///<repo>/<type>/<tag>
const kbsUriRegex = /^kbs:\/\/\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/;

export const confidentialFieldSchema = z
  .object({
    enabled: z.boolean(),
    resourceId: z.string(),
    runtimeClassName: z.string(),
  })
  .refine(
    (data) => {
      if (!data.enabled) {
        return true; // Skip validation when disabled
      }
      return kbsUriRegex.test(data.resourceId);
    },
    {
      message: 'Resource ID must be in format: kbs:///repo/type/tag',
      path: ['resourceId'],
    },
  )
  .refine(
    (data) => {
      if (!data.enabled) {
        return true; // Skip validation when disabled
      }
      return data.runtimeClassName.trim().length > 0;
    },
    {
      message: 'Runtime class name is required when confidential serving is enabled',
      path: ['runtimeClassName'],
    },
  );

const setConfidentialFieldData = (value: ConfidentialFieldValue): ConfidentialFieldValue => value;

const getInitialConfidentialFieldData = (value?: ConfidentialFieldValue): ConfidentialFieldValue => {
  if (value) {
    return value;
  }
  return { enabled: false, resourceId: '', runtimeClassName: '' };
};

/**
 * Type guard to check if a value is a K8sResourceCommon (has apiVersion and kind).
 */
const isK8sResourceCommon = (resource: unknown): resource is K8sResourceCommon =>
  typeof resource === 'object' &&
  resource !== null &&
  'apiVersion' in resource &&
  'kind' in resource;

/**
 * Returns true when KServe InferenceService is active.
 * Active when editing an InferenceService or when a ServingRuntime/Template is selected.
 */
export const isKServeInferenceServiceActive = (
  wizardState: RecursivePartial<WizardFormData['state']>,
): boolean => {
  const selection = wizardState.modelServer?.data?.selection;
  if (!selection) {
    return false;
  }

  const { template } = selection;

  if (!template || !isK8sResourceCommon(template)) {
    // Edit mode: has name and namespace but no template
    return !!(selection.name && selection.namespace);
  }

  // Check if it's a Template containing a ServingRuntime
  if (isTemplateKind(template)) {
    try {
      return isServingRuntimeKind(template.objects[0]);
    } catch {
      return false;
    }
  }

  // Check if it's a direct ServingRuntime
  try {
    return isServingRuntimeKind(template);
  } catch {
    return false;
  }
};

type ConfidentialFieldProps = {
  id: string;
  value?: ConfidentialFieldValue;
  onChange: (value: ConfidentialFieldValue) => void;
  isDisabled?: boolean;
};

const ConfidentialFieldComponent: React.FC<ConfidentialFieldProps> = ({
  id,
  value = { enabled: false, resourceId: '', runtimeClassName: '' },
  onChange,
  isDisabled,
}) => (
  <StackItem data-testid="confidential-field">
    <FormGroup
      label="Confidential model serving"
      fieldId={`${id}-enabled`}
      data-testid="confidential-field-group"
      labelHelp={
        <DashboardHelpTooltip
          content={
            <>
              Enable hardware-attested confidential model serving. Models are decrypted only inside
              a verified Trusted Execution Environment (TEE) using Intel TDX or AMD SEV-SNP.
              Requires encrypted model files and a configured Key Broker Service (KBS).
            </>
          }
        />
      }
    >
      <Checkbox
        label="Enable confidential serving"
        id={`${id}-enabled-checkbox`}
        name={`${id}-enabled-checkbox`}
        data-testid="confidential-enabled-checkbox"
        isChecked={value.enabled}
        isDisabled={isDisabled}
        onChange={(e, checked) =>
          onChange({ ...value, enabled: checked })
        }
      />
    </FormGroup>

    {value.enabled && (
      <>
        <FormGroup
          label="Resource ID"
          fieldId={`${id}-resource-id`}
          data-testid="confidential-resource-id-group"
          isRequired
          labelHelp={
            <DashboardHelpTooltip
              content={
                <>
                  KBS URI referencing the decryption key in the Key Broker Service. Format:
                  kbs:///repo/type/tag (e.g., kbs:///default/modelkeys/llama3-70b-prod)
                </>
              }
            />
          }
        >
          <TextInput
            id={`${id}-resource-id-input`}
            data-testid="confidential-resource-id-input"
            value={value.resourceId}
            onChange={(e, newValue) =>
              onChange({ ...value, resourceId: newValue })
            }
            isDisabled={isDisabled}
            placeholder="kbs:///default/modelkeys/my-model"
          />
        </FormGroup>

        <FormGroup
          label="Runtime class name"
          fieldId={`${id}-runtime-class`}
          data-testid="confidential-runtime-class-group"
          isRequired
          labelHelp={
            <DashboardHelpTooltip
              content={
                <>
                  Kubernetes runtime class for TEE workloads. Common values: kata-cc-tdx (Intel
                  TDX), kata-cc-sev-snp (AMD SEV-SNP). Must match your cluster's confidential
                  computing configuration.
                </>
              }
            />
          }
        >
          <TextInput
            id={`${id}-runtime-class-input`}
            data-testid="confidential-runtime-class-input"
            value={value.runtimeClassName}
            onChange={(e, newValue) =>
              onChange({ ...value, runtimeClassName: newValue })
            }
            isDisabled={isDisabled}
            placeholder="kata-cc-tdx"
          />
        </FormGroup>
      </>
    )}
  </StackItem>
);

type ConfidentialFieldType = WizardField<ConfidentialFieldValue, undefined>;

export const CONFIDENTIAL_FIELD_ID = 'kserve/confidential';

export const ConfidentialFieldWizardField: ConfidentialFieldType = {
  id: CONFIDENTIAL_FIELD_ID,
  step: 'advancedOptions',
  type: 'addition',
  isActive: isKServeInferenceServiceActive,
  reducerFunctions: {
    setFieldData: setConfidentialFieldData,
    getInitialFieldData: getInitialConfidentialFieldData,
    validationSchema: confidentialFieldSchema,
  },
  component: ConfidentialFieldComponent,
  getReviewSections: (value) => {
    if (!value.enabled) {
      return [];
    }
    return [
      {
        title: 'Confidential serving',
        items: [
          {
            key: 'confidential-enabled',
            label: 'Confidential serving',
            value: () => 'Enabled',
          },
          {
            key: 'confidential-resource-id',
            label: 'Resource ID',
            value: () => value.resourceId,
          },
          {
            key: 'confidential-runtime-class',
            label: 'Runtime class name',
            value: () => value.runtimeClassName,
          },
        ],
      },
    ];
  },
};
