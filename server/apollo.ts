import { z } from "zod";
import { config } from "./config.js";
import { HttpError } from "./errors.js";
import type { Contact, Lead, Profile } from "../shared/domain.js";

const personSchema = z
  .object({
    id: z.string(),
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
    last_name_obfuscated: z.string().nullish(),
    name: z.string().nullish(),
    title: z.string().nullish(),
    organization: z
      .object({
        id: z.string().nullish(),
        name: z.string(),
        primary_domain: z.string().nullish(),
        website_url: z.string().nullish(),
        industry: z.string().nullish(),
        city: z.string().nullish(),
        country: z.string().nullish(),
        estimated_num_employees: z.number().nullish(),
        short_description: z.string().nullish(),
        keywords: z.array(z.string()).nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export function apolloFilters(profile: Profile, page = 1) {
  return {
    person_titles: profile.titles,
    person_seniorities: profile.seniorities,
    organization_locations: profile.locations,
    organization_industries: profile.industries,
    organization_num_employees_ranges: profile.employeeRanges,
    include_similar_titles: true,
    page,
    per_page: 50,
  };
}
async function apolloRequest(
  path: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  if (!config.apolloKey)
    throw new HttpError(
      503,
      "Add APOLLO_API_KEY to connect live prospect search.",
    );
  const response = await fetch(`https://api.apollo.io/api/v1/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Api-Key": config.apolloKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok)
    throw new HttpError(
      response.status === 429 ? 429 : 502,
      response.status === 429
        ? "Apollo rate limit reached. Wait before trying again."
        : `Apollo could not complete the request (${response.status}). Check your API key and endpoint permissions.`,
    );
  return response.json();
}
export async function searchApollo(
  profile: Profile,
  page = 1,
): Promise<{ leads: Lead[]; total: number }> {
  const response = z
    .object({
      people: z.array(personSchema),
      total_entries: z.number().optional(),
      pagination: z.object({ total_entries: z.number() }).optional(),
    })
    .parse(
      await apolloRequest(
        "mixed_people/api_search",
        apolloFilters(profile, page),
      ),
    );
  const grouped = new Map<string, Lead>();
  for (const person of response.people) {
    const org = person.organization;
    if (!org) continue;
    let domain = org.primary_domain || "";
    if (!domain && org.website_url) {
      try {
        domain = new URL(org.website_url).hostname;
      } catch {
        /* Missing domain remains explicit. */
      }
    }
    const id = org.id || domain || `org-${person.id}`;
    const contact: Contact = {
      id: person.id,
      name:
        person.name ||
        [person.first_name, person.last_name || person.last_name_obfuscated]
          .filter(Boolean)
          .join(" ") ||
        "Name available after enrichment",
      title: person.title || "Role unavailable",
    };
    if (!grouped.has(id))
      grouped.set(id, {
        id,
        company: org.name,
        domain,
        industry: org.industry || "Industry unavailable",
        location:
          [org.city, org.country].filter(Boolean).join(", ") ||
          "Location unavailable",
        employees: org.estimated_num_employees ?? null,
        description:
          org.short_description ||
          "Company background is not available in this search result. Research this company to learn more.",
        keywords: org.keywords || [],
        contacts: [],
        stage: "new",
        source: "apollo",
        discoveredAt: new Date().toISOString(),
      });
    const lead = grouped.get(id)!;
    if (!lead.contacts.some((c) => c.id === person.id))
      lead.contacts.push(contact);
  }
  return {
    leads: [...grouped.values()],
    total:
      response.total_entries ||
      response.pagination?.total_entries ||
      response.people.length,
  };
}
export async function enrichContact(contact: Contact): Promise<Contact> {
  const data = z
    .object({
      person: z
        .object({
          id: z.string(),
          name: z.string().nullish(),
          title: z.string().nullish(),
          email: z.string().nullish(),
          email_status: z.string().nullish(),
          linkedin_url: z.string().nullish(),
        })
        .nullable(),
    })
    .parse(
      await apolloRequest("people/match", {
        id: contact.id,
        reveal_personal_emails: false,
        reveal_phone_number: false,
      }),
    );
  if (!data.person)
    throw new HttpError(
      404,
      "Apollo could not enrich this contact. Try another buyer or enter a known email in your draft.",
    );
  const p = data.person;
  return {
    ...contact,
    name: p.name || contact.name,
    title: p.title || contact.title,
    email: p.email || undefined,
    emailVerified: p.email_status === "verified",
    linkedin: p.linkedin_url || undefined,
  };
}
