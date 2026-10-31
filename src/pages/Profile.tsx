import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Building2,
  Target,
  MessageSquare,
  Info,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useAction } from "../lib/api";
import { profileSchema, employeeRanges, industries } from "../../shared/domain";
import type { Profile as ProfileData } from "../../shared/domain";
import { PageHeading, Busy } from "../components/ui";
const defaults: ProfileData = {
  name: "",
  company: "",
  website: "https://",
  role: "",
  offering: "",
  industries: [],
  locations: ["Saudi Arabia"],
  employeeRanges: ["201,500", "501,1000"],
  titles: ["Procurement Director", "Head of Procurement"],
  seniorities: ["director", "head"],
  keywords: [],
  tone: "Consultative",
  language: "English",
  timezone: "Asia/Riyadh",
  meetingMinutes: 30,
};
export function CommaInput({
  value,
  onChange,
  id,
  placeholder,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  id: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(value.join(", "));
  return (
    <input
      id={id}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}
export function Profile() {
  const { data } = useWorkspace(),
    action = useAction(),
    navigate = useNavigate(),
    [step, setStep] = useState(0);
  const {
    register,
    handleSubmit,
    control,
    trigger,
    formState: { errors },
  } = useForm<ProfileData>({
    resolver: zodResolver(profileSchema),
    defaultValues: data?.profile || defaults,
  });
  const steps = [
    { title: "Your company", icon: Building2 },
    { title: "Ideal customers", icon: Target },
    { title: "Your preferences", icon: MessageSquare },
  ];
  const next = async () => {
    const fields: (keyof ProfileData)[][] = [
      ["name", "company", "website", "role", "offering"],
      [
        "industries",
        "locations",
        "employeeRanges",
        "titles",
        "seniorities",
        "keywords",
      ],
    ];
    if (await trigger(fields[step])) setStep(step + 1);
  };
  const save = handleSubmit(async (values) => {
    try {
      await action.mutateAsync({
        path: "/profile",
        method: "PUT",
        body: values,
      });
      toast.success("Profile saved. Let’s find your next conversation.");
      navigate("/app/leads");
    } catch {
      /* Toast comes from mutation. */
    }
  });
  const error = (key: keyof ProfileData) =>
    errors[key] && (
      <small className="field-error" role="alert">
        {errors[key]?.message || "Choose at least one option."}
      </small>
    );
  return (
    <>
      <PageHeading
        title="A good match starts with you."
        description="Tell Jordy what you offer and who you want to reach."
      />
      <div className="profile-layout">
        <div className="profile-steps">
          {steps.map((s, i) => (
            <button
              type="button"
              className={`profile-step ${step === i ? "current" : ""} ${step > i ? "complete" : ""}`}
              key={s.title}
              onClick={() => {
                if (i < step) setStep(i);
              }}
              disabled={i > step}
            >
              <span>
                {step > i ? <Check size={18} /> : <s.icon size={19} />}
              </span>
              <div>
                <small>Step {i + 1}</small>
                <strong>{s.title}</strong>
              </div>
            </button>
          ))}
          <div className="profile-tip">
            <Sparkles size={23} />
            <h3>A little specificity helps.</h3>
            <p>
              Clear markets and buyer roles help Jordy focus on companies you
              can actually help.
            </p>
          </div>
        </div>
        <form
          className="panel profile-form"
          onSubmit={(event) => {
            if (step < 2) {
              event.preventDefault();
              void next();
            } else {
              void save(event);
            }
          }}
        >
          <div className="form-title">
            <span className="badge neutral">Step {step + 1} of 3</span>
            <h2>
              {
                [
                  "First, a little about your business.",
                  "Who’s your ideal customer?",
                  "Make Jordy sound like you.",
                ][step]
              }
            </h2>
            <p>
              {
                [
                  "This context helps Jordy introduce your company with confidence.",
                  "These preferences map to Apollo’s search filters and your lead fit score.",
                  "Set a voice and a meeting format that feel natural.",
                ][step]
              }
            </p>
          </div>
          {step === 0 && (
            <div className="form-fields">
              <div className="field-grid">
                <label htmlFor="name">
                  Your name
                  <input
                    id="name"
                    {...register("name")}
                    placeholder="e.g. Hassan"
                    autoComplete="name"
                  />
                  {error("name")}
                </label>
                <label htmlFor="role">
                  Your role
                  <input
                    id="role"
                    {...register("role")}
                    placeholder="e.g. Solutions Consultant"
                  />
                  {error("role")}
                </label>
                <label htmlFor="company">
                  Company name
                  <input
                    id="company"
                    {...register("company")}
                    placeholder="Your company"
                    autoComplete="organization"
                  />
                  {error("company")}
                </label>
                <label htmlFor="website">
                  Company website
                  <input
                    id="website"
                    {...register("website")}
                    placeholder="https://yourcompany.com"
                    type="url"
                  />
                  {error("website")}
                </label>
              </div>
              <label htmlFor="offering">
                What do you help your customers do?
                <textarea
                  id="offering"
                  {...register("offering")}
                  rows={5}
                  placeholder="Describe your product or service, the problem it solves, and what makes it useful."
                />
                {error("offering")}
                <small>
                  Be concrete. Include the business problem and the outcome you
                  help deliver.
                </small>
              </label>
            </div>
          )}
          {step === 1 && (
            <div className="form-fields">
              <fieldset>
                <legend>Target industries</legend>
                <Controller
                  name="industries"
                  control={control}
                  render={({ field }) => (
                    <div className="choice-chips">
                      {industries.map((v) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={field.value.includes(v)}
                          className={field.value.includes(v) ? "selected" : ""}
                          onClick={() =>
                            field.onChange(
                              field.value.includes(v)
                                ? field.value.filter((x) => x !== v)
                                : [...field.value, v],
                            )
                          }
                        >
                          {v}
                          {field.value.includes(v) && <Check size={14} />}
                        </button>
                      ))}
                    </div>
                  )}
                />
                {error("industries")}
                <small>Industry names follow Apollo’s exact categories.</small>
              </fieldset>
              <label htmlFor="locations">
                Target locations
                <Controller
                  name="locations"
                  control={control}
                  render={({ field }) => (
                    <CommaInput
                      id="locations"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Saudi Arabia, United Arab Emirates"
                    />
                  )}
                />
                <small>
                  Countries or cities, separated by commas. Matches company
                  headquarters.
                </small>
                {error("locations")}
              </label>
              <fieldset>
                <legend>Company size</legend>
                <Controller
                  name="employeeRanges"
                  control={control}
                  render={({ field }) => (
                    <div className="choice-chips">
                      {employeeRanges.map((v) => (
                        <button
                          type="button"
                          key={v}
                          className={field.value.includes(v) ? "selected" : ""}
                          aria-pressed={field.value.includes(v)}
                          onClick={() =>
                            field.onChange(
                              field.value.includes(v)
                                ? field.value.filter((x) => x !== v)
                                : [...field.value, v],
                            )
                          }
                        >
                          {v === "5001,1000000"
                            ? "5,001+"
                            : v.replace(",", "–")}{" "}
                          employees
                        </button>
                      ))}
                    </div>
                  )}
                />
                {error("employeeRanges")}
              </fieldset>
              <label htmlFor="titles">
                Buyer job titles
                <Controller
                  name="titles"
                  control={control}
                  render={({ field }) => (
                    <CommaInput
                      id="titles"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Procurement Director, IT Director"
                    />
                  )}
                />
                <small>
                  Separate titles with commas. Similar titles are included in
                  the search.
                </small>
                {error("titles")}
              </label>
              <fieldset>
                <legend>Buyer seniority</legend>
                <Controller
                  name="seniorities"
                  control={control}
                  render={({ field }) => (
                    <div className="choice-chips">
                      {(
                        [
                          "owner",
                          "founder",
                          "c_suite",
                          "vp",
                          "head",
                          "director",
                          "manager",
                          "senior",
                        ] as const
                      ).map((v) => (
                        <button
                          type="button"
                          key={v}
                          className={field.value.includes(v) ? "selected" : ""}
                          aria-pressed={field.value.includes(v)}
                          onClick={() =>
                            field.onChange(
                              field.value.includes(v)
                                ? field.value.filter((x) => x !== v)
                                : [...field.value, v],
                            )
                          }
                        >
                          {v === "c_suite"
                            ? "C-suite"
                            : v.charAt(0).toUpperCase() + v.slice(1)}
                        </button>
                      ))}
                    </div>
                  )}
                />
                {error("seniorities")}
              </fieldset>
              <label htmlFor="keywords">
                Relevance keywords
                <Controller
                  name="keywords"
                  control={control}
                  render={({ field }) => (
                    <CommaInput
                      id="keywords"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="automation, cloud, procurement"
                    />
                  )}
                />
                <small>
                  Optional. Used to score relevance against company
                  descriptions.
                </small>
                {error("keywords")}
              </label>
            </div>
          )}
          {step === 2 && (
            <div className="form-fields">
              <fieldset>
                <legend>Your outreach tone</legend>
                <Controller
                  name="tone"
                  control={control}
                  render={({ field }) => (
                    <div className="tone-options">
                      {(["Consultative", "Direct", "Warm"] as const).map(
                        (v, i) => (
                          <button
                            type="button"
                            key={v}
                            aria-pressed={field.value === v}
                            onClick={() => field.onChange(v)}
                            className={field.value === v ? "selected" : ""}
                          >
                            <strong>{v}</strong>
                            <small>
                              {
                                [
                                  "Thoughtful questions, a useful conversation.",
                                  "Clear, concise, straight to the point.",
                                  "Friendly, personal, easy to respond to.",
                                ][i]
                              }
                            </small>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                />
              </fieldset>
              <div className="field-grid">
                <label htmlFor="language">
                  Draft language
                  <select id="language" {...register("language")}>
                    <option>English</option>
                    <option>Arabic</option>
                  </select>
                </label>
                <label htmlFor="meetingMinutes">
                  Preferred meeting length
                  <select
                    id="meetingMinutes"
                    {...register("meetingMinutes", { valueAsNumber: true })}
                  >
                    {[15, 30, 45, 60].map((v) => (
                      <option value={v} key={v}>
                        {v} minutes
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label htmlFor="timezone">
                Calendar timezone
                <input
                  id="timezone"
                  {...register("timezone")}
                  placeholder="Asia/Riyadh"
                />
                {error("timezone")}
                <small>
                  Use an IANA timezone, such as Asia/Riyadh or Asia/Dubai.
                </small>
              </label>
              <div className="info-callout">
                <Info size={19} />
                <div>
                  <strong>Your Google account stays your choice.</strong>
                  <p>
                    Connect Gmail and Calendar from Connections when you’re
                    ready. Every email and invitation needs your approval.
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="form-footer">
            {step > 0 ? (
              <button
                className="button secondary"
                type="button"
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={16} />
                Back
              </button>
            ) : (
              <span />
            )}
            {step < 2 ? (
              <button
                key="continue"
                type="button"
                className="button primary"
                onClick={(event) => {
                  event.preventDefault();
                  void next();
                }}
              >
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button
                key="save-profile"
                type="submit"
                className="button primary"
                disabled={action.isPending}
              >
                {action.isPending ? (
                  <Busy text="Saving profile…" />
                ) : (
                  <>
                    Save profile & find leads <ArrowRight size={16} />
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
