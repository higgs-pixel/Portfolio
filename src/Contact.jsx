import { useState } from 'react';
import { person } from './content.js';

const LINKS = [
  ['Email', person.email, `mailto:${person.email}`],
  ['Phone', person.phone, `tel:${person.phone.replace(/\s/g, '')}`],
  ['LinkedIn', person.linkedin, `https://${person.linkedin}`],
  ['GitHub', person.github, `https://${person.github}`],
];

function Field({ name, label, error, as: Tag = 'input', ...rest }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <Tag id={name} name={name} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} {...rest} />
      {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
    </div>
  );
}

export default function Contact() {
  const [state, setState] = useState({ status: 'idle', error: '', fields: {} });

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ status: 'sending', error: '', fields: {} });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState({ status: 'error', error: body.error ?? '', fields: body.fields ?? {} });
        const first = Object.keys(body.fields ?? {})[0];
        if (first) form.elements[first].focus();
        else if (!body.error) throw new Error();
        return;
      }
      form.reset();
      setState({ status: 'sent', error: '', fields: {} });
    } catch {
      setState({ status: 'error', error: `Your message didn't go through. Try again, or email ${person.email}.`, fields: {} });
    }
  };

  return (
    <section id="contact" className="contact" data-shape="contact" tabIndex={-1}>
      <div className="contact-intro">
        <h2>Contact</h2>
        <p className="contact-line">Tell me what you want to build.</p>
        <dl className="links">
          {LINKS.map(([k, v, href]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd><a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{v}</a></dd>
            </div>
          ))}
          <div><dt>Based in</dt><dd>{person.location}</dd></div>
        </dl>
      </div>

      <form className="form" onSubmit={submit} noValidate>
        <Field name="name" label="Name" autoComplete="name" maxLength={100} error={state.fields.name} />
        <Field name="email" label="Email" type="email" autoComplete="email" maxLength={200} error={state.fields.email} />
        <Field name="message" label="Message" as="textarea" rows={5} maxLength={4000} error={state.fields.message} />
        <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <button className="button solid" disabled={state.status === 'sending'}>
          {state.status === 'sending' ? 'Sending' : 'Send message'}
        </button>
        <p className="form-status" role="status">
          {state.status === 'sent' && "Message sent. I'll reply to the email you gave."}
          {state.status === 'error' && state.error}
        </p>
      </form>
      <footer>{person.fullName}</footer>
    </section>
  );
}
