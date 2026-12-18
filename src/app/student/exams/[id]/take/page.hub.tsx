// Hub build only: one page serves every exam. The hub server hands it out for any /student/exams/<id>/take/.
import { ExamRoom } from '@/components/cbt/exam-room';

export const dynamicParams = false;

export async function generateStaticParams() {
  return [{ id: '_' }];
}

export default function TakeExamPage() {
  return <ExamRoom backHref="/student/exams" />;
}
