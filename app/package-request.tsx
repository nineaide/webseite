import { InquiryForm } from './inquiry-form';
export default function PackageRequest({
  initialInterest = '',
}: {
  initialInterest?: string;
}) {
  return (
    <div className="inquiry-page">
      <h1>Projekt anfragen</h1>
      <InquiryForm initialInterest={initialInterest} />
    </div>
  );
}
