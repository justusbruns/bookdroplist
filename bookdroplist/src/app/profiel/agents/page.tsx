import { redirect } from 'next/navigation'

// The agent instructions moved onto the profile page, under "API & CLI"
export default function AgentsPage() {
  redirect('/profiel#api')
}
