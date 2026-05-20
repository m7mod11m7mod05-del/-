/**
 * FAQ Component with Integrated Schema Markup
 * Optimized for SEO with FAQPage structured data
 */

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
  category?: string;
}

interface FAQSectionProps {
  title?: string;
  items: FAQItem[];
  schemaEnabled?: boolean;
  defaultExpanded?: number | null;
  allowMultipleOpen?: boolean;
  showCategories?: boolean;
}

const FAQSection = ({
  title,
  items,
  schemaEnabled = true,
  defaultExpanded = null,
  allowMultipleOpen = false,
  showCategories = false,
}: FAQSectionProps) => {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(
    defaultExpanded !== null ? new Set([defaultExpanded]) : new Set()
  );

  const toggleItem = (index: number) => {
    if (allowMultipleOpen) {
      const newExpanded = new Set(expandedItems);
      if (newExpanded.has(index)) {
        newExpanded.delete(index);
      } else {
        newExpanded.add(index);
      }
      setExpandedItems(newExpanded);
    } else {
      setExpandedItems(new Set([index]));
    }
  };

  // Generate FAQPage Schema
  const faqSchema = schemaEnabled
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((item, index) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
          about: {
            "@type": "Thing",
            name: item.category || `Question ${index + 1}`,
          },
        })),
      }
    : null;

  return (
    <>
      {/* FAQPage Schema for Google */}
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      <section className="faq-section">
        {title && (
          <h2 className="text-2xl font-bold mb-6 text-gray-900">{title}</h2>
        )}

        <div className="space-y-4">
          {items.map((item, index) => {
            const isExpanded = expandedItems.has(index);

            return (
              <div
                key={index}
                className={`border rounded-lg overflow-hidden transition-all duration-300 ${
                  isExpanded ? "border-blue-500 shadow-md" : "border-gray-200"
                }`}
              >
                <button
                  onClick={() => toggleItem(index)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left bg-white hover:bg-gray-50 transition-colors"
                  aria-expanded={isExpanded}
                  aria-controls={`faq-answer-${index}`}
                >
                  <span className="font-semibold text-gray-900 pr-4">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-gray-500 flex-shrink-0 transition-transform duration-300 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <div
                  id={`faq-answer-${index}`}
                  className={`overflow-hidden transition-all duration-300 ${
                    isExpanded ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                    {showCategories && item.category && (
                      <span className="inline-block px-2 py-1 text-xs font-medium text-blue-600 bg-blue-100 rounded mb-2">
                        {item.category}
                      </span>
                    )}
                    <p className="text-gray-700 leading-relaxed">{item.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
};

export default FAQSection;