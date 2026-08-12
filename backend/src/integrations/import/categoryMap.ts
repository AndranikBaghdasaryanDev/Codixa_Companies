/**
 * Sector → category mapping.
 *
 * Spec §8: "The exact initial categories should be derived from the provided
 * company dataset." So this map is built from the ~170 distinct raw sector
 * strings that actually occur in ARMENIA_IT_COMPANIES.md, not from a generic
 * industry taxonomy.
 *
 * A raw sector is split on `,` `/` and `+` — `AI/ML, Fintech` yields two
 * categories, `UI/UX + Web Dev` yields two. Unmapped tokens are reported by the
 * importer so the map can grow instead of silently dropping information.
 */

export interface CanonicalCategory {
  name: string;
  slug: string;
  description: string;
}

export const CANONICAL_CATEGORIES: CanonicalCategory[] = [
  { name: 'Software Development', slug: 'software-development', description: 'Custom software engineering and product development.' },
  { name: 'Web Development', slug: 'web-development', description: 'Websites, web applications and CMS work.' },
  { name: 'Mobile Development', slug: 'mobile-development', description: 'iOS, Android and cross-platform applications.' },
  { name: 'IT Services', slug: 'it-services', description: 'General IT service providers.' },
  { name: 'IT Support', slug: 'it-support', description: 'Helpdesk, maintenance and infrastructure support.' },
  { name: 'IT Consulting', slug: 'it-consulting', description: 'Advisory, systems integration and digital transformation.' },
  { name: 'Outsourcing', slug: 'outsourcing', description: 'Dedicated delivery teams for external clients.' },
  { name: 'Outstaffing', slug: 'outstaffing', description: 'Staff augmentation and engineer placement.' },
  { name: 'Digital Agency', slug: 'digital-agency', description: 'Full-service digital and creative agencies.' },
  { name: 'Marketing', slug: 'marketing', description: 'Digital marketing, SEO, adtech and growth.' },
  { name: 'Design', slug: 'design', description: 'Branding, graphic, 3D and product design.' },
  { name: 'UI/UX', slug: 'ui-ux', description: 'Interface and experience design.' },
  { name: 'Game Development', slug: 'game-development', description: 'Game studios and game technology.' },
  { name: 'iGaming', slug: 'igaming', description: 'Betting, casino and iGaming platforms.' },
  { name: 'SaaS', slug: 'saas', description: 'Subscription software products.' },
  { name: 'Product', slug: 'product', description: 'Product-led technology companies.' },
  { name: 'FinTech', slug: 'fintech', description: 'Payments, lending, regtech and financial software.' },
  { name: 'Banking', slug: 'banking', description: 'Banks and core banking software.' },
  { name: 'E-commerce', slug: 'e-commerce', description: 'Online retail platforms and commerce technology.' },
  { name: 'Cybersecurity', slug: 'cybersecurity', description: 'Security products, audits and defensive services.' },
  { name: 'AI', slug: 'ai', description: 'Artificial intelligence, machine learning and computer vision.' },
  { name: 'Data Science', slug: 'data-science', description: 'Analytics, business intelligence and data engineering.' },
  { name: 'Cloud/DevOps', slug: 'cloud-devops', description: 'Cloud infrastructure, CDN and DevOps platforms.' },
  { name: 'Hardware/EDA', slug: 'hardware-eda', description: 'Semiconductors, electronic design automation and hardware.' },
  { name: 'Telecommunications', slug: 'telecommunications', description: 'Telecom operators and communication platforms.' },
  { name: 'Networking/ISP', slug: 'networking-isp', description: 'Internet service providers, hosting and networking.' },
  { name: 'HealthTech', slug: 'healthtech', description: 'Medical, biotech and healthcare technology.' },
  { name: 'EdTech', slug: 'edtech', description: 'Education technology and training.' },
  { name: 'HR Tech', slug: 'hr-tech', description: 'Recruitment, job platforms and people technology.' },
  { name: 'Blockchain/Web3', slug: 'blockchain-web3', description: 'Blockchain, crypto and Web3 companies.' },
  { name: 'AR/VR', slug: 'ar-vr', description: 'Augmented and virtual reality.' },
  { name: 'IoT', slug: 'iot', description: 'Connected devices and smart systems.' },
  { name: 'Automation/Robotics', slug: 'automation-robotics', description: 'Industrial automation and robotics.' },
  { name: 'Enterprise Software', slug: 'enterprise-software', description: 'ERP, CRM and large-scale business systems.' },
  { name: 'E-Government', slug: 'e-government', description: 'Public sector and government digital systems.' },
  { name: 'Media', slug: 'media', description: 'Media, video, animation and publishing technology.' },
  { name: 'TravelTech', slug: 'traveltech', description: 'Travel, hospitality and booking technology.' },
  { name: 'LegalTech', slug: 'legaltech', description: 'Legal technology and compliance software.' },
  { name: 'QA/Testing', slug: 'qa-testing', description: 'Quality assurance and software testing.' },
  { name: 'Research', slug: 'research', description: 'R&D centres and scientific computing.' },
  { name: 'Developer Tools', slug: 'developer-tools', description: 'Tooling for software engineers.' },
  { name: 'Institutional', slug: 'institutional', description: 'Tech parks, associations, NGOs and support institutions.' },
  { name: 'Other', slug: 'other', description: 'Companies whose sector is not yet classified.' },
];

const S = (slug: string) => slug;

/** Exact token → category slug(s). Tokens are lowercased and trimmed. */
const TOKEN_MAP: Record<string, string[]> = {
  'software dev': [S('software-development')],
  'software development': [S('software-development')],
  'software development company': [S('software-development')],
  'custom software development': [S('software-development')],
  'software': [S('software-development')],
  'web dev': [S('web-development')],
  'web': [S('web-development')],
  'web development': [S('web-development')],
  'mobile dev': [S('mobile-development')],
  'mobile': [S('mobile-development')],
  'it services': [S('it-services')],
  'it': [S('it-services')],
  'it support': [S('it-support')],
  'support': [S('it-support')],
  'it consulting': [S('it-consulting')],
  'consulting': [S('it-consulting')],
  'systems integration': [S('it-consulting')],
  'outsourcing': [S('outsourcing')],
  'outstaffing': [S('outstaffing')],
  'digital agency': [S('digital-agency')],
  'digital marketing': [S('marketing')],
  'marketing': [S('marketing')],
  'marketing tech': [S('marketing')],
  'marketing automation': [S('marketing')],
  'seo': [S('marketing')],
  'adtech': [S('marketing')],
  'branding': [S('design')],
  'design': [S('design')],
  '3d': [S('design')],
  'ui/ux': [S('ui-ux')],
  'ui-ux': [S('ui-ux')],
  'ux': [S('ui-ux')],
  'game dev': [S('game-development')],
  'studio': [S('game-development')],
  'anti-cheat': [S('game-development')],
  'igaming': [S('igaming')],
  'saas': [S('saas')],
  'website builder': [S('saas')],
  'wordpress': [S('saas')],
  'product': [S('product')],
  'fintech': [S('fintech')],
  'fintech sw': [S('fintech')],
  'regtech': [S('fintech')],
  'insurtech': [S('fintech')],
  'p2p': [S('fintech')],
  'banking': [S('banking')],
  'բանկ': [S('banking')],
  'e-commerce': [S('e-commerce')],
  'e-commerce dev': [S('e-commerce')],
  'on-demand': [S('e-commerce')],
  'loyalty': [S('e-commerce')],
  'logistics': [S('e-commerce')],
  'cybersecurity': [S('cybersecurity')],
  'cybersecurity hub': [S('cybersecurity'), S('institutional')],
  'security': [S('cybersecurity')],
  'ai/ml': [S('ai')],
  'ai': [S('ai')],
  'ml': [S('ai')],
  'computer vision': [S('ai')],
  'quantum': [S('ai'), S('research')],
  'data science': [S('data-science')],
  'data': [S('data-science')],
  'bi': [S('data-science')],
  'cloud': [S('cloud-devops')],
  'devops': [S('cloud-devops')],
  'aws': [S('cloud-devops')],
  'cdn': [S('cloud-devops')],
  'hosting': [S('networking-isp')],
  'hardware': [S('hardware-eda')],
  'eda': [S('hardware-eda')],
  'electronics': [S('hardware-eda')],
  'engineering': [S('hardware-eda')],
  'telecom': [S('telecommunications')],
  'communications': [S('telecommunications')],
  'communications api': [S('telecommunications')],
  'messaging': [S('telecommunications')],
  'voip': [S('telecommunications')],
  'isp': [S('networking-isp')],
  'networking': [S('networking-isp')],
  'healthtech': [S('healthtech')],
  'healthtech ngo': [S('healthtech'), S('institutional')],
  'bio': [S('healthtech')],
  'edtech': [S('edtech')],
  'education': [S('edtech')],
  'training': [S('edtech')],
  'hr tech': [S('hr-tech')],
  'it recruitment': [S('hr-tech')],
  'job platform': [S('hr-tech')],
  'blockchain': [S('blockchain-web3')],
  'web3': [S('blockchain-web3')],
  'web3 ecosystem': [S('blockchain-web3')],
  'crypto': [S('blockchain-web3')],
  'ar/vr': [S('ar-vr')],
  'iot': [S('iot')],
  'smart home': [S('iot')],
  'automation': [S('automation-robotics')],
  'robotics': [S('automation-robotics')],
  'enterprise sw': [S('enterprise-software')],
  'erp': [S('enterprise-software')],
  'crm': [S('enterprise-software')],
  'business software': [S('enterprise-software')],
  'document mgmt': [S('enterprise-software')],
  'contech': [S('enterprise-software')],
  'e-government': [S('e-government')],
  'e-governance': [S('e-government')],
  'institutional': [S('institutional')],
  'tech park': [S('institutional')],
  'tech center': [S('institutional')],
  'ngo': [S('institutional')],
  'assoc.': [S('institutional')],
  'business assoc.': [S('institutional')],
  'directory': [S('institutional')],
  'events': [S('institutional')],
  'media': [S('media')],
  'video': [S('media')],
  'animation': [S('media')],
  'publishing': [S('media')],
  'audio': [S('media')],
  'social': [S('media')],
  'traveltech': [S('traveltech')],
  'hospitality': [S('traveltech')],
  'hospitality tech': [S('traveltech')],
  'legaltech': [S('legaltech')],
  'qa': [S('qa-testing')],
  'testing': [S('qa-testing')],
  'research': [S('research')],
  'r&d': [S('research')],
  'developer tools': [S('developer-tools')],
  'distribution': [S('it-services')],
  'software distribution': [S('it-services')],
  'it distribution': [S('it-services')],
  'gis': [S('data-science')],
  'tracking': [S('data-science')],
  'agtech': [S('other')],
  'incubator': [S('institutional')],

  // Fragments produced by splitting compound sectors on `/` and `+`.
  'ui': [S('ui-ux')],
  'ar': [S('ar-vr')],
  'vr': [S('ar-vr')],
  'dev': [S('software-development')],
  'systems': [S('it-consulting')],
  'content': [S('marketing')],

  // Group labels from the unverified candidate lists (Region E).
  'retail': [S('e-commerce')],
  'բանկեր': [S('banking')],
  'վճարային համակարգեր': [S('fintech')],
  'ֆինտեխ': [S('fintech')],
  'պետական': [S('e-government')],
};

export interface CategoryMappingResult {
  slugs: string[];
  unmappedTokens: string[];
}

export function mapSectorToCategories(rawSector: string | null): CategoryMappingResult {
  if (!rawSector) return { slugs: ['other'], unmappedTokens: [] };

  const tokens = rawSector
    .split(/[,/+]/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  const slugs = new Set<string>();
  const unmapped: string[] = [];

  for (const token of tokens) {
    const mapped = TOKEN_MAP[token];
    if (mapped) {
      mapped.forEach((slug) => slugs.add(slug));
      continue;
    }
    // Fall back to a containment check before giving up, so `Software Dev/UX`
    // style compounds that slipped past the split still land somewhere sane.
    const fuzzy = Object.keys(TOKEN_MAP).find(
      (key) => key.length > 2 && token.includes(key),
    );
    if (fuzzy) {
      TOKEN_MAP[fuzzy]!.forEach((slug) => slugs.add(slug));
    } else {
      unmapped.push(token);
    }
  }

  if (slugs.size === 0) slugs.add('other');
  return { slugs: [...slugs], unmappedTokens: unmapped };
}
