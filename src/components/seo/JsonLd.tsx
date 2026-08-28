import { appConfig } from "@/config/app";

type JsonLdProps = {
  data: Record<string, unknown> | Record<string, unknown>[];
};

export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export function websiteJsonLd() {
  const url = appConfig.siteUrl;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        name: appConfig.name,
        alternateName: [
          appConfig.searchName,
          "Aura Battle",
          "AuraBattles live",
        ],
        url,
        description: appConfig.description,
        inLanguage: "en",
        potentialAction: {
          "@type": "SearchAction",
          target: `${url}/match`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${url}/#organization`,
        name: appConfig.name,
        alternateName: appConfig.searchName,
        url,
        description: appConfig.description,
      },
      {
        "@type": "WebApplication",
        name: appConfig.name,
        alternateName: appConfig.searchName,
        url,
        applicationCategory: "GameApplication",
        operatingSystem: "Web",
        description: appConfig.description,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  };
}
