// /src/forms/form-mock-interview.tsx
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Interview } from "@/types";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { CustomBreadCrumb } from "@/components/custom-bread-crumb";
import { Headings } from "@/components/headings";
import { Button } from "@/components/ui/button";
import { Loader, Trash2 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { sendMessage } from "@/scripts/ai-studio";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/config/firebase.config";
import { toast } from "sonner";

interface FormMockInterviewProps {
  initialData: Interview | null;
}

const formSchema = z.object({
  position: z
    .string()
    .min(1, "Position is required")
    .max(100, "Position must be 100 characters or less"),
  description: z.string().min(10, "Description is required"),
  // keep numeric for RHF; coerce handles accidental string
  experience: z.coerce
    .number()
    .min(0, "Experience cannot be empty or negative"),
  techStack: z.string().min(1, "Tech stack must be at least a character"),
});

type FormData = z.infer<typeof formSchema>;

type QAItem = { question: string; answer: string };

export const FormMockInterview = ({ initialData }: FormMockInterviewProps) => {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema) as Resolver<FormData>,
    defaultValues: initialData ?? {
      position: "",
      description: "",
      experience: 0,
      techStack: "",
    },
    mode: "onChange",
  });

  const { isValid, isSubmitting } = form.formState;
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { userId } = useAuth();

  const title = initialData ? initialData.position : "Create a new mock interview";
  const breadCrumpPage = initialData ? initialData.position : "Create";
  const actions = initialData ? "Save Changes" : "Create";
  const toastMessage = initialData
    ? { title: "Updated..!", description: "Changes saved successfully..." }
    : { title: "Created..!", description: "New Mock Interview created..." };

  const cleanJsonResponse = (responseText: string): QAItem[] => {
    let cleanText = (responseText ?? "").trim();

    // strip code fences/backticks if model adds them
    cleanText = cleanText.replace(/```(?:json)?|```|`/g, "");

    // find first JSON array
    const jsonArrayMatch = cleanText.match(/\[[\s\S]*\]/);
    if (!jsonArrayMatch) {
      throw new Error("AI did not return a JSON array.");
    }

    const parsed = JSON.parse(jsonArrayMatch[0]);

    if (!Array.isArray(parsed)) {
      throw new Error("Parsed AI output is not an array.");
    }

    // light validation
    const normalized: QAItem[] = parsed
      .map((item: unknown) => {
        if (typeof item !== "object" || item === null) return null;
        const record = item as Record<string, unknown>;
        const rawQuestion = record["question"];
        const rawAnswer = record["answer"];
        const question =
          typeof rawQuestion === "string"
            ? rawQuestion
            : String(rawQuestion ?? "");
        const answer =
          typeof rawAnswer === "string" ? rawAnswer : String(rawAnswer ?? "");
        return {
          question: question.trim(),
          answer: answer.trim(),
        };
      })
      .filter((i): i is QAItem => !!i && !!i.question && !!i.answer);

    if (normalized.length === 0) {
      throw new Error("No valid Q&A items found in AI output.");
    }

    return normalized.slice(0, 5); // keep the first 5, per prompt
  };

  const generateAiResult = async (data: FormData): Promise<QAItem[]> => {
    const prompt = `
You are an experienced technical interviewer. Generate a JSON array with exactly 5 objects.
Each object must have:
- "question": a concise, role-relevant interview question
- "answer": a detailed, correct answer

Base it on:
- Job Position: ${data.position}
- Job Description: ${data.description}
- Years of Experience Required: ${data.experience}
- Tech Stacks: ${data.techStack}

Return ONLY a JSON array. No prose, no markdown, no backticks.
Example shape:
[
  {"question":"...", "answer":"..."},
  ...
]
    `.trim();

    const aiText = await sendMessage(prompt);
    return cleanJsonResponse(aiText);
  };

  const onSubmit = async (data: FormData) => {
    try {
      setIsLoading(true);

      const aiResult = await generateAiResult(data);

      if (initialData) {
        if (!isValid) return;
        await updateDoc(doc(db, "interviews", initialData.id), {
          ...data,
          questions: aiResult,
          updatedAt: serverTimestamp(),
        });
        toast(toastMessage.title, { description: toastMessage.description });
      } else {
        if (!isValid) return;
        const interviewRef = await addDoc(collection(db, "interviews"), {
          ...data,
          userId: userId ?? null,
          questions: aiResult,
          createdAt: serverTimestamp(),
        });
        const id = interviewRef.id;
        await updateDoc(doc(db, "interviews", id), {
          id,
          updatedAt: serverTimestamp(),
        });
        toast(toastMessage.title, { description: toastMessage.description });
      }

      navigate("/generate", { replace: true });
    } catch (error: unknown) {
      console.error(error);
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "string"
          ? error
          : "Something went wrong. Please try again later.";
      toast.error("Error..", {
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialData) {
      form.reset({
        position: initialData.position,
        description: initialData.description,
        experience: initialData.experience,
        techStack: initialData.techStack,
      });
    }
  }, [initialData, form]);

  return (
    <div className="w-full flex-col space-y-4">
      <CustomBreadCrumb
        breadCrumbPage={breadCrumpPage}
        breadCrumpItems={[{ label: "Mock Interviews", link: "/generate" }]}
      />

      <div className="mt-4 flex items-center justify-between w-full">
        <Headings title={title} isSubHeading />

        {initialData && (
          <Button
            size={"icon"}
            variant={"ghost"}
            type="button"
            onClick={() => toast("Coming soon", { description: "Delete action" })}
            aria-label="Delete interview"
          >
            <Trash2 className="text-red-500 min-w-4 min-h-4" />
          </Button>
        )}
      </div>

      <Separator className="my-4" />

      <div className="my-6" />

      <FormProvider {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full p-8 rounded-lg flex-col flex items-start justify-start gap-6 shadow-md"
        >
          <FormField
            control={form.control}
            name="position"
            render={({ field }) => (
              <FormItem className="w-full space-y-2">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Job Role / Job Position</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Input
                    className="h-12"
                    disabled={isLoading}
                    placeholder="e.g. Full Stack Developer"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="w-full space-y-2">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Job Description</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Textarea
                    className="min-h-28"
                    disabled={isLoading}
                    placeholder="Briefly describe the responsibilities and focus areas…"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="experience"
            render={({ field }) => (
              <FormItem className="w-full space-y-2">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Years of Experience</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Input
                    type="number"
                    className="h-12"
                    disabled={isLoading}
                    placeholder="e.g. 5"
                    value={
                      Number.isFinite(field.value as unknown as number)
                        ? (field.value as number)
                        : 0
                    }
                    onChange={(e) =>
                      field.onChange(
                        e.currentTarget.value === ""
                          ? 0
                          : e.currentTarget.valueAsNumber
                      )
                    }
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                    min={0}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="techStack"
            render={({ field }) => (
              <FormItem className="w-full space-y-2">
                <div className="w-full flex items-center justify-between">
                  <FormLabel>Tech Stacks</FormLabel>
                  <FormMessage className="text-sm" />
                </div>
                <FormControl>
                  <Textarea
                    className="min-h-20"
                    disabled={isLoading}
                    placeholder="e.g. React, TypeScript, Node.js, PostgreSQL…"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <div className="w-full flex items-center justify-end gap-4">
            <Button
              type="reset"
              size={"sm"}
              variant={"outline"}
              disabled={isSubmitting || isLoading}
              onClick={() =>
                form.reset({
                  position: "",
                  description: "",
                  experience: 0,
                  techStack: "",
                })
              }
            >
              Reset
            </Button>
            <Button
              type="submit"
              size={"sm"}
              disabled={isSubmitting || !isValid || isLoading}
            >
              {isLoading ? (
                <Loader className="text-gray-50 animate-spin" />
              ) : (
                actions
              )}
            </Button>
          </div>
        </form>
      </FormProvider>
    </div>
  );
};
