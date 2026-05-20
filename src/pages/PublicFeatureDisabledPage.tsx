import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const PublicFeatureDisabledPage = () => (
  <main className="min-h-screen bg-background px-4 py-16">
    <Card className="mx-auto max-w-xl rounded-3xl">
      <CardContent className="space-y-5 p-8 text-center">
        <p className="text-sm font-semibold text-primary">الصفحات العامة غير مفعلة حاليًا</p>
        <h1 className="text-2xl font-bold text-foreground">هذه الصفحة غير متاحة الآن</h1>
        <p className="text-sm leading-7 text-muted-foreground">
          تم عزل صفحات المشاريع العامة خلف Feature Flag حتى لا تؤثر على لوحة المستخدم أو مسارات المنصة الحالية.
        </p>
        <Button asChild>
          <Link to="/">العودة للرئيسية</Link>
        </Button>
      </CardContent>
    </Card>
  </main>
);

export default PublicFeatureDisabledPage;
