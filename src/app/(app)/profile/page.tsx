"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Calendar } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate, getInitials } from "@/lib/utils";

interface ProfileData {
  id: string;
  name: string;
  email: string;
  profileImage: string;
  createdAt: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = React.useState<ProfileData | null>(null);
  const [name, setName] = React.useState("");
  const [profileImage, setProfileImage] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setProfile(d.user);
          setName(d.user.name || "");
          setProfileImage(d.user.profileImage || "");
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          profileImage: profileImage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update profile.");
        return;
      }
      setProfile(data.user);
      toast.success("Profile updated!");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-bold tracking-tight">
          Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update how your friends see you across groups and leaderboards.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={profileImage} alt={name} />
            <AvatarFallback className="text-lg">
              {getInitials(name || "FF")}
            </AvatarFallback>
          </Avatar>
          <div>
            <CardTitle>{profile?.name || "Loading..."}</CardTitle>
            <CardDescription>{profile?.email}</CardDescription>
            {profile?.createdAt && (
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                Member since {formatDate(profile.createdAt)}
              </p>
            )}
          </div>
        </CardHeader>

        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Full Name</Label>
              <Input
                id="profile-name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-email">Email Address</Label>
              <Input
                id="profile-email"
                value={profile?.email || ""}
                disabled
                className="opacity-70"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-image">Profile Picture URL (optional)</Label>
              <Input
                id="profile-image"
                type="url"
                placeholder="https://example.com/avatar.jpg"
                value={profileImage}
                onChange={(e) => setProfileImage(e.target.value)}
              />
            </div>
          </CardContent>

          <CardFooter className="flex justify-end">
            <Button type="submit" disabled={saving || !profile}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
