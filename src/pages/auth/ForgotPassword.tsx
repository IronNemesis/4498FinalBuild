import { Link } from 'react-router-dom'
import AuthScreen from '../../components/AuthScreen'
export default function ForgotPassword() {
  return (
    <AuthScreen>
      <h1>Sign-in help</h1>
      <p className="lede">
        Grading accounts use the password <strong>surf1234</strong>. Choose a demo account on the
        sign-in page.
      </p>
      <p>
        For an instructor account, ask the owner for a reset link. The owner can create one from
        Instructors and open it from Demo → In-app notifications. This demo does not send recovery
        email.
      </p>
      <Link className="btn primary mt-lg" to="/">
        Back to sign in
      </Link>
    </AuthScreen>
  )
}
