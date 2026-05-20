/**
 * Structured Data Validator Component
 * Tool for testing and validating schema markup
 */

import { useState } from "react";

interface ValidationResult {
  type: string;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

interface SchemaValidatorProps {
  schemas?: Record<string, unknown>[];
  onValidate?: (results: ValidationResult[]) => void;
}

const SchemaValidator = ({ schemas = [], onValidate }: SchemaValidatorProps) => {
  const [isValidating, setIsValidating] = useState(false);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const validateSchema = (schema: Record<string, unknown>, type: string): ValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields based on schema type
    const requiredFields: Record<string, string[]> = {
      Organization: ["@type", "name", "url"],
      WebSite: ["@type", "name", "url"],
      WebPage: ["@type", "name", "url"],
      Article: ["@type", "headline", "url"],
      FAQPage: ["@type", "mainEntity"],
      LocalBusiness: ["@type", "name", "address"],
      Product: ["@type", "name"],
      Video: ["@type", "name", "uploadDate"],
      Event: ["@type", "name", "startDate"],
    };

    const required = requiredFields[type] || ["@type", "name"];

    required.forEach((field) => {
      if (!schema[field]) {
        errors.push(`Missing required field: ${field}`);
      }
    });

    // Check @context
    if (!schema["@context"] || schema["@context"] !== "https://schema.org") {
      warnings.push("Expected @context to be 'https://schema.org'");
    }

    // Check @type
    if (!schema["@type"]) {
      errors.push("Missing @type field");
    }

    // Validate specific schema types
    if (type === "Article" && !schema["datePublished"] && !schema["dateModified"]) {
      warnings.push("Article should have datePublished or dateModified");
    }

    if (type === "Video" && !schema["thumbnailUrl"]) {
      warnings.push("Video should have thumbnailUrl for better visibility");
    }

    if (type === "FAQPage" && !Array.isArray(schema["mainEntity"])) {
      errors.push("FAQPage must have mainEntity array with Question objects");
    }

    // Check for deprecated properties
    const deprecatedProperties = ["additionalType", "alternateName", "description"];

    return {
      type,
      valid: errors.length === 0,
      errors,
      warnings,
    };
  };

  const runValidation = () => {
    setIsValidating(true);

    const validationResults = schemas.map((schema) => {
      const type = Array.isArray(schema["@type"])
        ? String(schema["@type"][0])
        : String(schema["@type"] || "Unknown");
      return validateSchema(schema, type);
    });

    setResults(validationResults);
    setIsValidating(false);

    if (onValidate) {
      onValidate(validationResults);
    }
  };

  return (
    <div className="p-4 border rounded-lg bg-gray-50">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full text-left"
      >
        <span className="font-semibold">Schema Validator</span>
        <span className="text-sm text-gray-500">
          {isOpen ? "Hide" : "Show"} Validation
        </span>
      </button>

      {isOpen && (
        <div className="mt-4">
          <button
            onClick={runValidation}
            disabled={isValidating}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {isValidating ? "Validating..." : "Run Validation"}
          </button>

          {results.length > 0 && (
            <div className="mt-4 space-y-4">
              {results.map((result, index) => (
                <div
                  key={index}
                  className={`p-4 rounded border ${
                    result.valid
                      ? "bg-green-50 border-green-200"
                      : "bg-red-50 border-red-200"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {result.valid ? (
                      <span className="text-green-600">✓</span>
                    ) : (
                      <span className="text-red-600">✗</span>
                    )}
                    <span className="font-semibold">{result.type}</span>
                  </div>

                  {result.errors.length > 0 && (
                    <div className="mb-2">
                      <span className="text-sm font-medium text-red-600">Errors:</span>
                      <ul className="mt-1 text-sm text-red-700 list-disc list-inside">
                        {result.errors.map((error, i) => (
                          <li key={i}>{error}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.warnings.length > 0 && (
                    <div>
                      <span className="text-sm font-medium text-yellow-600">Warnings:</span>
                      <ul className="mt-1 text-sm text-yellow-700 list-disc list-inside">
                        {result.warnings.map((warning, i) => (
                          <li key={i}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SchemaValidator;