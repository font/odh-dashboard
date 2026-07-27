import type { InferenceServiceKind } from '@odh-dashboard/model-serving/shared';
import type { ConfidentialFieldValue } from './ConfidentialField';

export const applyConfidentialToInferenceService = (
  inferenceService: InferenceServiceKind,
  confidentialData: ConfidentialFieldValue,
): InferenceServiceKind => {
  const result = structuredClone(inferenceService);

  if (confidentialData.enabled) {
    // Set the confidential stanza on the model
    result.spec.predictor.model = {
      ...result.spec.predictor.model,
      confidential: {
        enabled: true,
        resourceId: confidentialData.resourceId,
      },
    };

    // Set the runtimeClassName on the predictor
    result.spec.predictor.runtimeClassName = confidentialData.runtimeClassName;
  } else {
    // Remove confidential fields if disabled
    if (result.spec.predictor.model?.confidential) {
      delete result.spec.predictor.model.confidential;
    }
    if (result.spec.predictor.runtimeClassName) {
      delete result.spec.predictor.runtimeClassName;
    }
  }

  return result;
};

export const extractConfidentialFromInferenceService = (
  inferenceService: InferenceServiceKind,
): ConfidentialFieldValue => {
  const confidential = inferenceService.spec.predictor.model?.confidential;
  const runtimeClassName = inferenceService.spec.predictor.runtimeClassName;

  if (confidential?.enabled) {
    return {
      enabled: true,
      resourceId: confidential.resourceId || '',
      runtimeClassName: runtimeClassName || '',
    };
  }

  return {
    enabled: false,
    resourceId: '',
    runtimeClassName: '',
  };
};
