import { ContactForm } from '@/components/sections/ContactForm';
import { CopyEmail } from '@/components/sections/CopyEmail';
import { Icon } from '@/components/ui/icons';
import type { FormConfig } from '@/data/form-config-type';
import { email, whatsappUrl } from '@/data/site';

export function Contact({ config }: { config: FormConfig }) {
  return (
    <section className="contact" id="contact">
     <div className="wrap section contact-grid">
      <div>
       <div className="profile"><img src="/assets/avatar.webp" alt="" width="52" height="52" /><span className="availability">Available for work</span></div>
       <h2>Let’s build <br />something.</h2>
       <p id="contact-intro">{config.intro}</p>
       <div className="row email"><a href={`mailto:${email}`}>{email}</a><CopyEmail /></div>
       <a className="whatsapp" href={whatsappUrl} rel="noopener" target="_blank">
         <Icon name="whatsapp" />Chat on WhatsApp
       </a>
      </div>
       <ContactForm config={config} />
     </div>
    </section>
  );
}
