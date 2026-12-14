require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const { publicQuiz, gradeQuiz, PASSING_SCORE, hasEnglishQuiz } = require('./quiz');
const EN = require('./content.en');
const { MODULE_EXTRAS } = require('./moduleExtras');
const { createAccessPolicy } = require('./access');
const {
    SESSION_COOKIE, SESSION_DAYS, createGoogleVerifier,
    createSessionToken, readSessionToken, parseCookies, sessionCookie
} = require('./auth');
const { createSheetPurchaseStore, createSheetWaitlistStore, normalizeEmail } = require('./purchases');
const { parseGrowPayment, toNumber } = require('./grow');
const crypto = require('crypto');
const { createFeedbackHandler } = require('./feedback');

// מודולי הקורס - תוכן לימודי מורחב, תרגילי התנסות ומבחנים
const modulesDatabase = [
    {
        moduleNumber: 1,
        title: 'יסודות הבינה המלאכותית',
        description: 'מהו מודל שפה, איך AI חושב ועקרונות הזהב.',
        content: `<h3>📘 שיעור 1: מבוא מעמיק לעולם ה-LLM ועקרונות יסוד</h3>
                  <p>מודל שפה גדול (<b>Large Language Model</b>) הוא רשת נוירונים מלאכותית שאומנה על כמויות מידע טקסטואליות עצומות. חשוב להבין את נקודת המוצא: המודל <b>אינו</b> מנוע חיפוש ואינו "מבין" משמעות כמו בן אנוש — הוא מחשב בכל רגע נתון מהו הטוקן (חלק המילה) הבא בעל ההסתברות הגבוהה ביותר להופיע בהסתמך על ההקשר שסיפקתם לו.</p>
                  
                  <h4>💡 מנגנון הפעולה: טוקניזציה, חלון הקשר, System מול User וחיפוש רשת</h4>
                  <ul>
                      <li><b>טוקנים (Tokens):</b> המודל לא קורא מילים שלמות אלא מפרק טקסט ליחידות קטנות. לדוגמה: משפט של 10 מילים באנגלית הוא כ-13 טוקנים, בעוד אותו משפט בעברית יכול להתפרק ל-25–30 טוקנים — ולכן שיחות ארוכות בעברית ממלאות את ההקשר מהר יותר.</li>
                      <li><b>חלון הקשר (Context Window):</b> "שולחן העבודה" הזמני של המודל — כמות הטקסט (השאלה שלכם + היסטוריית השיחה + התשובה) שהוא מסוגל "לזכור" ברגע נתון. כששיחה נהיית ארוכה מדי, המודל מתחיל "לשכוח" את תחילתה — ולכן עדיף לפתוח שיחה חדשה כשעוברים נושא.</li>
                      <li><b>System Prompt מול User Prompt:</b> ה-<i>System Prompt</i> הוא סט הכללים הקבוע של המערכת ברקע (למשל "ענה תמיד בעברית קצרה"), וה-<i>User Prompt</i> הוא הבקשה הספציפית שאתם כותבים עכשיו.</li>
                      <li><b>ידע קפוא (Knowledge Cutoff) מול חיפוש רשת (Web Grounding):</b> מודל בלי גישה לאינטרנט יודע רק עד תאריך האימון שלו. כשצריך מידע עדכני (מחירים, חדשות, חוקים חדשים), ודאו שמצב חיפוש הרשת מופעל.</li>
                  </ul>

                  <h4>🌟 שלושת עקרונות הזהב לפרומפטינג מקצועי</h4>
                  <ul>
                      <li><b>1. בהירות וספציפיות:</b> הימנעו מניסוחים כלליים כמו "כתוב לי על שיווק". נסחו במדויק: קהל יעד, מטרה, אורך וטון.</li>
                      <li><b>2. הקשר עשיר (Context):</b> ספקו למודל רקע. מי אתם? למי מיועד הפלט? מה כבר ניסיתם?</li>
                      <li><b>3. הפרדת נתונים (Delimiters):</b> השתמשו בסימונים כמו <code>"""</code>, <code>---</code> או תגיות XML כגון <code>&lt;article&gt;</code> כדי להפריד באופן חד בין ההנחיות לבין הטקסט הגולמי לעיבוד.</li>
                  </ul>

                  <h4>🆚 השוואה חיה: לפני ואחרי</h4>
                  <div style="background-color:#fef2f2; border-right:4px solid #dc2626; padding:10px; margin-bottom:10px; border-radius:4px;">
                      <b>❌ פרומפט חלש:</b> "תסכם לי את המאמר הזה" -> <i>תוצאה:</i> סיכום ארוך, כללי, שלעיתים מפספס את הנקודה העסקית שלך.
                  </div>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">סכם את הטקסט שבתוך תגיות &lt;article&gt; עבור מנכ"ל של חברת סטארטאפ.
הפק בדיוק 3 נקודות מפתח: (1) הבעיה, (2) הפתרון, (3) ההשפעה הכספית.
אל תוסיף מידע שלא מופיע בטקסט.

&lt;article&gt;
[הדבק כאן את הטקסט]
&lt;/article&gt;</pre>

                  <h4>❓ שאלות נפוצות של לומדים</h4>
                  <ul>
                      <li><b>האם לכתוב בעברית או באנגלית?</b> המודלים המובילים (ChatGPT, Claude, Gemini) מבינים עברית מצוין. למשימות טכניות או קוד מורכב, לפעמים אנגלית תיתן דיוק מעט גבוה יותר, אך לעבודה יומיומית בעברית עדיף לכתוב בעברית.</li>
                      <li><b>מה עושים אם התשובה לא יצאה טובה?</b> אל תתחילו מאפס — כתבו הוראת תיקון ממוקדת ("קצר את סעיף 2 לחצי והוסף דוגמה מספרית"), או עדכנו את הפרומפט המקורי ושלחו בשיחה נקייה.</li>
                  </ul>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ צ'ק-ליסט מהיר לפני שליחה:</b> הגדרתי קהל יעד? ציינתי אורך/פורמט? הפרדתי את הטקסט הגולמי בסימונים ברורים?
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> כנסו ל-ChatGPT או Claude, וכתבו פרומפט המבקש סיכום של מאמר. השתמשו בתגיות <code>&lt;article&gt;[הדבק מאמר כאן]&lt;/article&gt;</code> והנחו את המודל להוציא רק 3 נקודות מפתח מרכזיות.
                  </div>`
    },
    {
        moduleNumber: 2,
        title: 'אנטומיה של פרומפט',
        description: 'Role, Context, Objective, Constraints ופורמט פלט.',
        content: `<h3>📘 שיעור 2: מבנה הפרומפט המושלם (הנדסה מבוססת 5 רכיבים)</h3>
                  <p>ההבדל בין משתמש מזדמן למהנדס פרומפטים הוא <b>מבנה חזרתי</b>. במקום לאלתר משפט בכל שיחה מחדש, אנחנו מרכיבים את הפרומפט מ־5 אבני בניין קבועות שמכוונות את המודל לפלט מדויק ועקבי:</p>
                  
                  <ol>
                      <li><b>Role (תפקיד / פרסונה):</b> מגדיר מאיזו נקודת מבט מקצועית המודל יחשוב ויכתוב (אוצר מילים, רמת עומק, סגנון).</li>
                      <li><b>Context (הקשר ורקע):</b> הסביבה העסקית או האישית — מי הלקוח, מה כבר קרה, ומה המטרה הגדולה.</li>
                      <li><b>Objective (המשימה המדויקת):</b> פועל ברור של מה צריך לייצר עכשיו (לנתח, לנסח, להשוות, לתקן).</li>
                      <li><b>Constraints (מגבלות וחוקים):</b> גבולות גזרה שמונעים "התפזרות" והזיות (מגבלת מילים, שפה, איסור על המצאת נתונים).</li>
                      <li><b>Output Format (פורמט הפלט):</b> הצורה המדויקת של התשובה (טבלה, רשימה ממוספרת, JSON, כותרות קבועות).</li>
                  </ol>

                  <h4>📝 תבנית פרומפט מהונדסת ומוכנה להעתקה</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:ltr; text-align:left; overflow-x:auto;">[Role]: Act as an expert B2B copywriter.
[Context]: We are launching a premium eco-friendly water bottle for office teams.
[Objective]: Write 3 catchy slogans for LinkedIn ads.
[Constraints]: Maximum 6 words per slogan. Do not use the words "Green" or "Eco".
[Output Format]: Markdown table with columns: Slogan, Target Emotion, CTA.</pre>

                  <h4>⚠️ טעויות נפוצות במבנה הפרומפט</h4>
                  <ul>
                      <li><b>הוראות שליליות בלבד:</b> לכתוב "אל תכתוב ארוך" פחות יעיל מלכתוב "כתוב עד 80 מילים" (תנו יעד חיובי ומדיד).</li>
                      <li><b>שכחת Output Format:</b> כשלא מגדירים פורמט, המודל כותב פסקאות ארוכות שקשה לסרוק או להדביק למצגת/קוד.</li>
                      <li><b>העמסת יתר של משימות:</b> אם מבקשים באותו פרומפט גם לחקור, גם לתרגם וגם לעצב מצגת — פצלו לשלבים.</li>
                  </ul>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ כלל זהב (ומתי לא צריך 5 רכיבים):</b> למשימה מהירה או במודלי חשיבה (Reasoning) מספיקים <code>Objective + Constraints + Format</code>. למשימה עסקית מורכבת או חוזרת — שלבו את כל 5 הרכיבים (ואפשר להוסיף גם רכיב שישי: <b>Examples / Tone</b> — דוגמה אחת לסגנון הרצוי).
                  </div>

                  <h4>🔄 שדרוג צעד-אחר-צעד מול העיניים</h4>
                  <ul>
                      <li><b>שלב 1 (חלש):</b> "כתוב מייל ללקוח על איחור במשלוח."</li>
                      <li><b>שלב 2 (+ תפקיד והקשר):</b> "פעל כמנהל שירות לקוחות. כתוב מייל ללקוח עסקי על איחור של יומיים במשלוח ציוד."</li>
                      <li><b>שלב 3 (+ מגבלות ופורמט):</b> "...בטון אמפתי ומקצועי, עד 90 מילים, בלי להאשים את חברת השליחויות, וסיים בהצעת פיצוי של 10% להזמנה הבאה."</li>
                  </ul>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> קחו משימה מהעבודה או הלימודים שלכם ופרקו אותה לפרומפט בנוי לפי 5 הרכיבים הללו. הריצו אותו מול המודל וראו כמה הפלט איכותי יותר בהשוואה לשאלה קצרה.
                  </div>`
    },
    {
        moduleNumber: 3,
        title: 'טכניקות מקצועיות',
        description: 'Zero-shot, Few-shot, Chain Prompting ו-Meta Prompting.',
        content: `<h3>📘 שיעור 3: טכניקות מתקדמות - מעבר משאילתה להנדסת מערכת</h3>
                  <p>כאשר המשימות מורכבות, דורשות דיוק לוגי או תבנית פלט קשוחה, פרומפט רגיל לא מספיק. כאן נכנסות לתמונה 4 טכניקות ליבה של הנדסת פרומפטים:</p>
                  
                  <h4>1. Zero-shot vs. Few-shot Prompting</h4>
                  <p><b>Zero-shot:</b> בקשת משימה ישירה ללא דוגמאות (למשל: "תרגם את המשפט הזה").<br>
                  <b>Few-shot:</b> מתן 2–4 דוגמאות של קלט ופלט בתוך הפרומפט כדי "ללמד" את המודל את הטון והמבנה המדויק לפני המשימה האמיתית.</p>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">סווג כל פנייה למחלקה המתאימה בלבד:
פנייה: "החיוב החודשי כפול" -> מחלקה: גבייה
פנייה: "המסך קופא בהתחברות" -> מחלקה: תמיכה טכנית
פנייה: "רוצה לשדרג לחבילת צוות" -> מחלקה:</pre>

                  <h4>2. Chain of Thought (CoT - שרשרת חשיבה)</h4>
                  <p>הטכניקה החשובה ביותר במודלים רגילים להפחתת הזיות ושיפור חישובים ולוגיקה. הוספת ההנחיה <b>"פרק את השלבים וחשב שלב אחר שלב לפני התשובה הסופית"</b> מאלצת את המודל לייצר טוקנים של חשיבה ביניים במקום לקפוץ לניחוש. <i>שימו לב:</i> במודלי Reasoning ייעודיים (כמו o3, DeepSeek-R1 או Extended Thinking) החשיבה מובנית אוטומטית — שם עדיף להתמקד במטרה ובמגבלות ולא להכתיב שלבי חשיבה מלאכותיים.</p>

                  <h4>3. Chain Prompting (שרשור פרומפטים)</h4>
                  <p>במשימות גדולות (בניית מצגת, אפיון מערכת, כתיבת מדריך), מפצלים לשלבים: שלב א' — ראשי פרקים -> שלב ב' — ביקורת ושיפור -> שלב ג' — כתיבת כל פרק בנפרד. כך מקבלים איכות גבוהה פי כמה.</p>

                  <h4>4. Self-Critique &amp; Meta Prompting</h4>
                  <ul>
                      <li><b>Self-Critique (ביקורת עצמית):</b> בסוף פרומפט חשוב הוסיפו: <i>"בדוק את תשובתך מול כל המגבלות, אתר 2 חולשות או טעויות ותקן אותן לפני ההגשה"</i>.</li>
                      <li><b>Meta Prompting:</b> בקשו מהמודל לשמש כמהנדס פרומפטים: <i>"ראיין אותי ב-3 שאלות קצרות כדי להבין את הצורך שלי, ואז כתוב עבורי את הפרומפט המושלם"</i>.</li>
                  </ul>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ מתי להשתמש במה?</b> דוגמאות קבועות -> <b>Few-shot</b> | חישוב/לוגיקה -> <b>Chain of Thought</b> | פרויקט גדול -> <b>Chain Prompting</b>.
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> תנו למודל חידת היגיון קשה ללא הנחיות (Zero-shot) ובדקו אם צדק. לאחר מכן, פתחו צ'אט חדש ותנו לו את אותה החידה, אך הפעם הוסיפו בסוף: "תאר את תהליך החשיבה שלך ופתור שלב אחר שלב". השוו את התוצאות.
                  </div>`
    },
    {
        moduleNumber: 4,
        title: 'ChatGPT',
        description: 'עבודה עם קבצים, מחקר, תמונות, Projects ו-GPTs.',
        content: `<h3>📘 שיעור 4: ChatGPT — המדריך המלא לעבודה מעשית</h3>
                  <p><b>ChatGPT</b> מבית OpenAI הוא הכלי הפופולרי והמגוון ביותר בעולם ה-AI. הסיבה פשוטה: הוא בנוי כ"אולר שוויצרי" שמשלב בממשק אחד שיחה רגילה, מחקר באינטרנט, ניתוח קבצי Excel עם Python, יצירת תמונות, עריכת מסמכים ב-Canvas וקול בזמן אמת.</p>

                  <h4>🧭 איך עובדים עם ChatGPT בפועל? (צעד אחר צעד)</h4>
                  <ol>
                      <li><b>בחירת המצב המתאים:</b> בשיחה רגילה המודל עונה מיד. למשימות לוגיות קשות בחרו במודל <b>Thinking / Reasoning</b>; לשאלות הדורשות מידע עדכני מהיום — ודאו שאייקון <b>חיפוש הרשת (Search)</b> מופעל.</li>
                      <li><b>העלאת קבצים וניתוח נתונים (Advanced Data Analysis):</b> לחצו על <code>+</code> והעלו Excel, CSV, PDF או תמונה. ChatGPT כותב ומריץ קוד <b>Python</b> בסביבה מבודדת (Sandbox) כדי לבצע חישובים אמיתיים ולא לנחש מספרים.</li>
                      <li><b>עבודה ב-Canvas (קנבס):</b> כשכותבים מאמר, מייל ארוך או קוד — הפעילו Canvas. נפתח מסך מפוצל שבו אפשר לסמן פסקה אחת ולבקש "תקצר רק את הפסקה הזו" בלי להרוס את שאר הטקסט.</li>
                      <li><b>Deep Research (מחקר מעמיק):</b> כשצריך סקירת שוק או השוואת מתחרים — מפעילים Deep Research. המודל גולש לעשרות אתרים במשך מספר דקות ומחזיר דוח מפורט עם קישורים למקורות.</li>
                      <li><b>Projects, Custom GPTs ו-Memory:</b> ב-<b>Projects</b> שומרים קבצים והנחיות קבועות לפרויקט; ב-<b>Custom GPTs</b> בונים בוט קבוע לצוות; וב-<b>Memory</b> קובעים מה המודל יזכור עליכם (כדאי לכבות או לעבוד ב-Temporary Chat כשבודקים חומר רגיש).</li>
                  </ol>

                  <h4>💼 על מה הכי כדאי לעבוד עם ChatGPT?</h4>
                  <ul>
                      <li><b>ניתוח דוחות כספיים, מכירות ו-Excel:</b> ניקוי נתונים, חישוב מגמות, מציאת חריגות והפקת גרפים להורדה.</li>
                      <li><b>מחקר שוק וסיעור מוחות שיווקי:</b> קבלת תמונה רחבה מהרשת, רעיונות לקמפיינים, כותרות ותסריטים.</li>
                      <li><b>יצירת תמונות ועיצוב ראשוני:</b> הפקת תמונות למצגות, איורים לפוסטים וסקיצות לפרסום.</li>
                      <li><b>עוזר יומיומי מגוון:</b> תרגום, סיכום פגישות, ניסוח מיילים ובניית טבלאות השוואה.</li>
                  </ul>

                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">פעל כאנליסט נתונים בכיר.
בדוק את קובץ המכירות המצורף בעזרת Python בלבד:
1. נקה שורות כפולות או חסרות ודווח כמה הוסרו.
2. הצג את 3 המוצרים הרווחיים ביותר ואת החודש החלש ביותר עם מספרים מדויקים.
3. צור גרף עמודות נקי והמלץ על 2 צעדים עסקיים לחודש הבא.</pre>

                  <h4>⚠️ טעות נפוצה בניתוח קבצים ותמונות</h4>
                  <p>גם כשמעלים צילומי מסך או קובצי PDF סרוקים, ChatGPT משלב ראייה ממוחשבת עם Python. אם לא מבקשים במפורש להריץ חישוב על הקובץ ולהציג את השלבים, המודל עלול לספק סיכום אינטואיטיבי חלקי. תמיד בקשו: <i>"חשב באמצעות Python והצג את המספרים המדויקים מתוך הקובץ בלבד"</i>.</p>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> העלו קובץ אקסל פשוט או קובץ טקסט עם נתונים ל-ChatGPT, וכתבו לו: "פעל כאנליסט נתונים, בצע ניתוח מגמות של הקובץ המצורף והצג לי גרף ויזואלי של התוצאות".
                  </div>`
    },
    {
        moduleNumber: 5,
        title: 'Claude',
        description: 'Projects, Artifacts, מסמכים גדולים, קוד ו-MCP.',
        content: `<h3>📘 שיעור 5: Claude — המדריך המלא לכתיבה איכותית, מסמכים וקוד</h3>
                  <p><b>Claude</b> מבית Anthropic (שהוקמה על ידי חוקרים בכירים לשעבר מ-OpenAI) נחשב בעיני אנשי תוכנה, כותבים ומשפטנים לכלי המדויק והטבעי ביותר לכתיבה, הבנת ניואנסים ובניית אפליקציות.</p>

                  <h4>🧭 איך עובדים עם Claude בפועל? (צעד אחר צעד)</h4>
                  <ol>
                      <li><b>בחירת דגם ומצב חשיבה:</b> לעבודה מהירה יומיומית בחרו בדגם Sonnet; למשימות ארכיטקטורה או ניתוח משפטי מורכב — הפעילו <b>Extended Thinking</b> (חשיבה מורחבת) כדי שהמודל יתכנן לפני המענה.</li>
                      <li><b>שימוש ב-Artifacts (ארטיפקטים):</b> כשמבקשים קוד HTML/React, תרשים זרימה (Mermaid), מצגת או מחשבון — Claude פותח חלונית חיה בצד המסך שמריצה את האפליקציה בזמן אמת ומאפשרת ללחוץ ולבדוק מיד.</li>
                      <li><b>הקמת Claude Project:</b> במקום להדביק מסמכי רקע בכל שיחה, פותחים Project, מעלים לשם את מדריך המותג, קוד הפרויקט או החוזים, וכותבים ב-<b>Project Instructions</b> את כללי הזהב הקבועים שלכם.</li>
                      <li><b>הגדרת Styles (סגנון כתיבה):</b> אפשר לבחור סגנון קצר, פורמלי או להעלות 2–3 דוגמאות כתיבה שלכם כדי ש-Claude יאמץ את הקול האישי שלכם.</li>
                      <li><b>Claude Code (למתכנתים):</b> כלי שורת פקודה ותוסף IDE שמתחבר ישירות לתיקיית הפרויקט, קורא קבצים, עורך ומריץ בדיקות אוטומטיות.</li>
                  </ol>

                  <h4>💼 על מה הכי כדאי לעבוד עם Claude?</h4>
                  <ul>
                      <li><b>כתיבת תוכנה ובניית כלים מאפס:</b> קוד נקי, סדר ארכיטקטוני והבנה עמוקה של הקשרים בין קבצים.</li>
                      <li><b>ניתוח מסמכים ארוכים, חוזים ונהלים:</b> הפקת סיכונים, השוואת גרסאות של חוזה ואיתור סעיפים חסרים.</li>
                      <li><b>כתיבה קריאטיבית ושיווקית בעברית ובאנגלית:</b> פחות "קלישאות AI" ויותר ניסוח טבעי שמרגיש אנושי.</li>
                      <li><b>תרשימים, דפי נחיתה ומחשבונים אינטראקטיביים:</b> דרך Artifacts בלחיצת כפתור.</li>
                  </ul>

                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">בנה לי מחשבון תזרים מזומנים חודשי ב-HTML יחיד עם Tailwind CSS.
תמיכה מלאה בעברית (RTL), גרף הוצאות מול הכנסות, וכפתור איפוס.
הצג כאפליקציה אינטראקטיבית ב-Artifact.</pre>

                  <h4>📄 טיפ חשוב לעבודה עם מסמכים ארוכים</h4>
                  <p>שימו את המסמך בראש הפרומפט בתוך תגיות XML (<code>&lt;document&gt;...&lt;/document&gt;</code>) ואת השאלה שלכם <b>בסוף</b> (מיקום השאלה בסוף משפר משמעותית את הדיוק). בקשו: <i>"צטט תחילה את הסעיפים הרלוונטיים, ורק אז ענה על השאלה"</i>.</p>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> כנסו ל-Claude, וכתבו לו בפרומפט: "בנה לי מחשבון אינטראקטיבי לעיצוב תקציב חודשי באמצעות HTML ו-Tailwind CSS". צפו כיצד כלי ה-Artifacts נפתח ומציג לכם את המחשבון עובד בצד.
                  </div>`
    },
    {
        moduleNumber: 6,
        title: 'Gemini',
        description: 'שילוב Google Workspace, Drive, Docs ו-NotebookLM.',
        content: `<h3>📘 שיעור 6: Gemini ו-NotebookLM — המדריך המלא לאקוסיסטם של גוגל</h3>
                  <p><b>Gemini</b> מבית Google DeepMind נבנה מהיסוד כמודל רב-אופני (טקסט, תמונה, אודיו ווידאו) עם שני יתרונות עצומים שאין לאף מתחרה באותה רמה: <b>חלון הקשר של עד 2 מיליון טוקנים</b> וחיבור טבעי ישירות לתוך חשבון ה-<b>Google Workspace</b> שלכם.</p>

                  <h4>🧭 איך עובדים עם Gemini בפועל? (צעד אחר צעד)</h4>
                  <ol>
                      <li><b>גישה ישירה לקבצים ומיילים עם <code>@</code>:</b> בתיבת השיחה הקלידו <code>@Google Drive</code>, <code>@Gmail</code> או <code>@Google Docs</code>. המודל ניגש רק לקבצים שיש לכם הרשאה אליהם — ציינו שם תיקייה או מסמך מדויק כדי למנוע "רעש".</li>
                      <li><b>העלאת וידאו, אודיו וספרים שלמים:</b> בזכות חלון ההקשר הענק, אפשר להעלות סרטון הרצאה של שעה או ספר PDF של 400 עמודים ולבקש חילוץ רגעים מרכזיים לפי דקות או פרקים.</li>
                      <li><b>עבודה מתוך Docs ו-Gmail:</b> אם יש לכם מנוי Workspace AI, כפתור Gemini מופיע ישירות בתוך מסמך Docs או ב-Gmail כדי לנסח, לסכם שרשור מיילים ארוך או לבנות טבלה ב-Sheets.</li>
                      <li><b>שימוש ב-Gems (מקבילה ל-Custom GPTs):</b> אפשר לשמור עוזרים אישיים קבועים ב-Gemini למשימות חוזרות כמו "מאמן אנגלית" או "עורך מסמכים".</li>
                  </ol>

                  <h4>📚 כלי המחקר NotebookLM (חובה להכיר!)</h4>
                  <p>בשונה מצ'אט רגיל שעונה מהזיכרון הכללי שלו, <b>NotebookLM</b> (<a class="text-blue-700 underline" href="https://notebooklm.google.com/" target="_blank" rel="noopener noreferrer">notebooklm.google.com</a>) עונה <b>אך ורק על סמך המקורות שהעליתם</b> (PDF, קישורי אתרים, סרטוני YouTube, מסמכי Docs) ומצרף קישור מדויק לציטוט בכל תשובה. בלחיצת כפתור אפשר לייצר <b>Mind Map</b>, מדריך לימוד (Study Guide), או <b>Customize Audio Overview</b> — פודקאסט קולי של שני מגישים שדנים בחומר שלכם לפי הדגשים שביקשתם.</p>

                  <h4>💼 על מה הכי כדאי לעבוד עם Gemini ו-NotebookLM?</h4>
                  <ul>
                      <li><b>למידה לבחינות ומחקר אקדמי/מקצועי:</b> העלאת 10 מאמרים ל-NotebookLM וקבלת סיכומים מאומתים בלי הזיות.</li>
                      <li><b>סיכום פגישות מוקלטות ווידאו ארוך:</b> העלאת הקלטה וקבלת רשימת החלטות ומשימות לפי זמן.</li>
                      <li><b>עבודה שוטפת על מסמכי החברה ב-Drive:</b> הצלבת מידע בין תיקיות ומציאת מיילים חשובים.</li>
                  </ul>

                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">@Google Drive חפש בתיקייה "פרויקט 2026" את סיכומי הישיבות מהחודש האחרון.
הפק טבלת משימות הכוללת: משימה, אחראי, תאריך יעד, ושם המסמך שממנו היא נלקחה.
אם לא צוין תאריך יעד במסמך — כתוב "לא הוגדר" ואל תנחש.</pre>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> כנסו לאתר NotebookLM של גוגל, העלו מסמך לימודי או קישור למאמר, ובקשו ממנו לייצר עבורכם "Study Guide" (מדריך לימוד) הכולל שאלות ותשובות על החומר, ולאחר מכן האזינו ל-Audio Overview.
                  </div>`
    },
    {
        moduleNumber: 7,
        title: 'DeepSeek',
        description: 'יכולות, מגבלות, כתיבת קוד, לוגיקה והשוואה למודלים.',
        content: `<h3>📘 שיעור 7: מהפכת מודלי החשיבה (Reasoning / Thinking) ו-DeepSeek</h3>
                  <p>עד לא מזמן, מודלי שפה ענו מיד — מילה אחרי מילה. <b>DeepSeek-R1</b> הצית מהפכה כשהראה שאפשר לאמן מודל באמצעות <b>למידת חיזוק (Reinforcement Learning)</b> לחשוב בשקט לפני שהוא עונה. כיום הקטגוריה הזו נקראת <b>Reasoning / Thinking Models</b> וקיימת בכל החברות המובילות (OpenAI o3/o4, Claude Extended Thinking, Gemini Thinking ו-DeepSeek-R1).</p>
                  
                  <h4>🧠 מה קורה בתוך אזור ה-"Thought" (ומה כדאי לחפש בו)?</h4>
                  <p>כאשר מפעילים מצב <b>Reasoning</b>, המודל פותח שלב ביניים שבו הוא מפרק את הבעיה, בודק הנחות, מגלה סתירות, מתקן את עצמו ("רגע, שכחתי מקרה קצה X...") ורק כשהוא מגיע לפתרון יציב — הוא מציג את התשובה הסופית. <b>טיפ למקצוענים:</b> אל תדלגו על קריאת ה-Thought — אם המודל הניח הנחה שגויה בתחילת החשיבה, תזהו זאת מיד ותתקנו את הפרומפט.</p>

                  <h4>📝 איך כותבים פרומפט למודל חשיבה (שונה ממודל רגיל!)</h4>
                  <p>טעות נפוצה היא להכתיב למודל חשיבה "תחשוב שלב 1, שלב 2...". מודלי Reasoning חושבים טוב יותר כשנותנים להם <b>מטרה ברורה, הקשר מלא ומגבלות קשיחות</b>, ומשאירים להם לתכנן את דרך הפתרון לבד.</p>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">אנו מפתחים מנגנון תמחור מדורג ל-SaaS:
- עד 10 משתמשים: 20$ לחודש קבוע.
- 11–50 משתמשים: 3$ לכל משתמש נוסף.
- מעל 50 משתמשים: 2$ לכל משתמש נוסף + 10% הנחה על החשבון הכולל.
חשב את העלות החודשית עבור 12, 50 ו-80 משתמשים, והצג נוסחה נקייה ב-JavaScript כולל בדיקת קלט שלילי.</pre>

                  <h4>⚠️ מתי לא צריך מודל חשיבה? וממה להיזהר?</h4>
                  <ul>
                      <li><b>מתי לא צריך:</b> בניסוח מייל קצר, תרגום פשוט או סיעור מוחות מהיר — מודל חשיבה איטי יותר ללא צורך.</li>
                      <li><b>פרטיות מידע:</b> בגרסת האונליין החינמית של DeepSeek המידע נשמר בשרתי החברה בסין — אין להזין נתונים עסקיים רגישים או מידע אישי של לקוחות.</li>
                  </ul>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> כנסו ל-DeepSeek, הפעילו את מצב "DeepSeek-R1" (Reasoning), ותנו לו משימת תכנות מורכבת או חידה לוגית קשה. עקבו אחר תהליך החשיבה שלו (Thought) כדי לראות איך הוא מפרק בעיות.
                  </div>`
    },
    {
        moduleNumber: 8,
        title: 'השוואת מודלים',
        description: 'איזה מודל מתאים לאיזו משימה ותרגול פרומפטים במקביל.',
        content: `<h3>📘 שיעור 8: מטריצת החלטה להתאמת המודל האופטימלי למשימה</h3>
                  <p>אין "מודל אחד שהכי טוב בהכל". מקצוען אמיתי בוחר את הכלי לפי סוג המשימה, אורך החומר והסיכון לטעויות. הטבלה הבאה היא המדריך המהיר שלכם לבחירה נכונה:</p>
                  
                  <table border="1" style="width:100%; text-align:right; border-collapse:collapse; margin-top:15px; margin-bottom:15px; font-size:0.9em;">
                    <tr style="background-color:#1e40af; color:white;">
                      <th style="padding:10px; border:1px solid #cbd5e1;">משפחת מודלים</th>
                      <th style="padding:10px; border:1px solid #cbd5e1;">חוזקות ליבה</th>
                      <th style="padding:10px; border:1px solid #cbd5e1;">מתי להשתמש?</th>
                      <th style="padding:10px; border:1px solid #cbd5e1;">מתי לא / מגבלה</th>
                    </tr>
                    <tr>
                      <td style="padding:10px; border:1px solid #cbd5e1;"><b>Claude (Anthropic)</b></td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">כתיבת קוד מאפס, לוגיקה, כתיבה טבעית ואיכותית.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">בניית אפליקציות, מאמרים ארוכים, ניתוח חוזים.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">לא לייצור תמונות או סנכרון Drive מובנה.</td>
                    </tr>
                    <tr>
                      <td style="padding:10px; border:1px solid #cbd5e1;"><b>ChatGPT (OpenAI)</b></td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">ניתוח נתונים ב-Python, Canvas, Deep Research, תמונות.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">קבצי Excel/CSV, מחקר שוק, עבודה יומיומית מגוונת.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">בדיקה ידנית נדרשת על חישובים בלי Python.</td>
                    </tr>
                    <tr>
                      <td style="padding:10px; border:1px solid #cbd5e1;"><b>Gemini (Google)</b></td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">חלון הקשר ענק (2M), סנכרון Workspace, NotebookLM.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">ספרים שלמים, וידאו, מסמכי Drive ומיילים.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">מיקוד תיקייה נדרש כדי לא למשוך רעש.</td>
                    </tr>
                    <tr>
                      <td style="padding:10px; border:1px solid #cbd5e1;"><b>Reasoning (o3 / R1)</b></td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">חשיבה עמוקה, מתמטיקה, דיבאגינג וארכיטקטורה.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">בעיות לוגיות קשות, תיקון באגים מורכבים.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">איטי ומיותר למיילים קצרים או תרגום.</td>
                    </tr>
                    <tr>
                      <td style="padding:10px; border:1px solid #cbd5e1;"><b>מהירים (Flash / Mini / Haiku)</b></td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">מהירות שיא ועלות נמוכה פי 10–20.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">סיווג פניות, חילוץ שדות, אוטומציות בהיקף גדול.</td>
                      <td style="padding:10px; border:1px solid #cbd5e1;">לא לתכנון מערכות מורכב או ניסוח משפטי.</td>
                    </tr>
                  </table>

                  <h4>🔄 טכניקת ההצלבה (Cross-Checking)</h4>
                  <p>במשימות קריטיות (חוזה, אסטרטגיה, קוד חשוב): תנו ל-<b>Claude</b> לייצר את הטיוטה, והעתיקו אותה ל-<b>ChatGPT</b> או <b>DeepSeek</b> עם הבקשה: <i>"בקר את הטיוטה הזו ומצא 5 חולשות או מקרי קצה שפוספסו"</i>.</p>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ כלל אצבע לבחירה מהירה:</b> קבצי Excel -> <b>ChatGPT</b> | קוד וכתיבה -> <b>Claude</b> | מסמכים ענקיים ו-Drive -> <b>Gemini</b> | מתמטיקה ולוגיקה קשה -> <b>DeepSeek-R1</b>.
                  </div>`
    },
    {
        moduleNumber: 9,
        title: 'AI בעולם האמיתי',
        description: 'מחקר, תכנות, ניתוח נתונים, אוטומציות ויצירת תוכן.',
        content: `<h3>📘 שיעור 9: יישומים מעשיים בעולם התעסוקה והעסקים</h3>
                  <p>הנדסת פרומפטים הופכת מכלי ניסיוני לחיסכון של שעות עבודה מדי שבוע רק כשבונים <b>תבניות קבועות (SOPs)</b> שאפשר להפעיל שוב ושוב.</p>
                  
                  <h4>🚀 4 יישומים מיידיים שאפשר להטמיע היום</h4>
                  <ul>
                      <li><b>שיווק ויצירת תוכן:</b> הפקת גאנט תוכן חודשי ממוקד פרסונה, עם מגבלות אורך, קריאה לפעולה (CTA) ואיסור על קלישאות שיווקיות.</li>
                      <li><b>פיתוח תוכנה מואץ:</b> הבחנה בין <b>Autocomplete</b> (השלמת שורה תוך כדי הקלדה ב-Copilot) לבין <b>Agentic Coding</b> (סוכנים כמו Claude Code ו-Cursor שמתכננים, עורכים מספר קבצים ומריצים בדיקות אוטומטיות).</li>
                      <li><b>משאבי אנוש ושירות לקוחות (Human-in-the-Loop):</b> סינון קורות חיים מול דרישות תפקיד או ניסוח טיוטת מענה ללקוח מתוך נהלי החברה — תמיד עם <b>אישור אנושי</b> לפני שליחה החוצה.</li>
                      <li><b>ניהול ופרודוקטיביות:</b> הפיכת תמלול ישיבה גולמי לסיכום החלטות, בעלי תפקידים ותאריכי יעד תוך 15 שניות.</li>
                  </ul>

                  <h4>📋 תבנית מוכנה לסיכום ישיבה (העתק-הדבק לעבודה)</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">פעל כמנהל פרויקטים בכיר. נתח את תמלול הישיבה שבתוך &lt;transcript&gt;.
הפק 3 חלקים בלבד:
1. החלטות שהתקבלו (רשימה ממוספרת).
2. טבלת משימות: משימה | אחראי | תאריך יעד (אם לא נאמר — כתוב "חסר").
3. שאלות פתוחות שדורשות המשך בירור.

&lt;transcript&gt;
[הדבק כאן את התמלול]
&lt;/transcript&gt;</pre>

                  <div style="background-color:#fef2f2; border-right:4px solid #dc2626; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🛡️ כלל אבטחה בעבודה:</b> לפני שמדביקים מידע ארגוני, בדקו מדיניות פרטיות — הסירו מספרי ת"ז, סיסמאות, פרטי אשראי ונתוני לקוחות מזהים.
                  </div>`
    },
    {
        moduleNumber: 10,
        title: 'רמת Master וסוכנים',
        description: 'בניית מערכות AI, Multi-Agent Workflows והערכת איכות.',
        content: `<h3>📘 שיעור 10: ארכיטקטורת סוכנים (Agents) והעתיד של עולם ה-AI</h3>
                  <p>השלב המתקדם ביותר בעולם ה-AI הוא המעבר משיחה בודדת מול מודל לבניית <b>מערכות סוכנים (Multi-Agent Workflows)</b> שמבצעות משימות מורכבות מקצה לקצה.</p>
                  
                  <h4>🤖 Workflow קבוע מול Agent אוטונומי</h4>
                  <ul>
                      <li><b>Workflow (תהליך מובנה):</b> שלבים ידועים מראש שקבעתם בקוד (למשל: תמלל פגישה -> סכם -> שלח לטיוטה). יציב, זול וקל לבדיקה — ולרוב מתאים ל-80% מהמשימות בארגונים.</li>
                      <li><b>Agent (סוכן אוטונומי):</b> מודל שקיבל <b>תפקיד + מגבלות + כלים</b> ומחליט בעצמו איזה כלי להפעיל, מתי לבדוק תוצאה ומתי לנסות שוב עד להשגת המטרה.</li>
                  </ul>

                  <h4>📊 Evals — איך יודעים שהמערכת באמת עובדת?</h4>
                  <p>לפני שמשחררים סוכן ללקוחות, מריצים <b>Evals (הערכת איכות שיטתית)</b>: בודקים אותו על 20–50 מקרי מבחן אמיתיים (כולל מקרי קצה) ומודדים אחוזי הצלחה, דיוק וזמן תגובה — במקום לסמוך על בדיקה אחת מוצלחת.</p>

                  <h4>🔄 זרימת עבודה קלאסית של 3 סוכנים (Multi-Agent)</h4>
                  <ul>
                      <li><b>סוכן 1 (המתכנן / המבצע):</b> מקבל את המשימה ומייצר טיוטה ראשונה (קוד, מאמר, דוח).</li>
                      <li><b>סוכן 2 (מבקר האיכות - QA / Critic):</b> בודק את התוצר מול רשימת כללים קשיחה, מאתר באגים, סתירות או חוסרים ומחזיר משוב ממוקד.</li>
                      <li><b>סוכן 3 (המאשר / הארכיטקט):</b> מוודא שהתוצר הסופי עומד ב-100% בדרישות המשתמש המקוריות, ורק אז משחרר פלט.</li>
                  </ul>

                  <h4>📝 פרומפט תבניתי להרצת "מיני צוות סוכנים" בצ'אט אחד</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">בצע את המשימה הבאה ב-3 תפקידים נפרדים לפי הסדר:
1. [היוצר]: כתוב הצעת מחיר ראשונית ללקוח עבור [השירות].
2. [המבקר]: אתר 3 חולשות, חוסרים או הבטחות מסוכנות בטיוטה.
3. [העורך הראשי]: כתוב את הגרסה הסופית המתוקנת לאחר פתרון כל ההערות.</pre>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ כלל זהב לבניית סוכנים:</b> תמיד הגדירו לסוכן <b>גבולות ברורים ותנאי עצירה</b> (מתי לעצור ולבקש אישור אנושי, במיוחד לפני פעולות בלתי הפיכות כמו מחיקה או שליחת מייל ללקוח).
                  </div>`
    },
    {
        moduleNumber: 11,
        title: 'API - ממשקי תכנות ואינטגרציה',
        description: 'מהו API, איך מודלי שפה נחשפים כ-API, מפתחות הרשאה, ודוגמה מהקורס עצמו.',
        content: `<h3>📘 שיעור 11: מהו API, ואיך "מדברים" עם מודל שפה בקוד</h3>
                  <p>עד עכשיו עבדנו עם AI דרך ממשק צ'אט. אבל כשרוצים לחבר בינה מלאכותית לתוך אתר, אפליקציה או אוטומציה ארגונית (בדיוק כמו ה-LMS הזה), התוכנה צריכה "לדבר" עם המודל מאחורי הקלעים — וזה בדיוק תפקידו של <b>API (Application Programming Interface)</b>.</p>

                  <h4>🔌 מהו REST API בפשטות?</h4>
                  <p>תחשבו על API כמו מלצר במסעדה: האפליקציה שלכם (הסועד) לא נכנסת למטבח (שרתי המודל), אלא שולחת בקשת HTTP לכתובת מוגדרת (<b>Endpoint</b>) עם שיטה קבועה (<code>GET</code> לקבלת מידע, <code>POST</code> לשליחת מידע), ומקבלת תשובה מסודרת בפורמט <b>JSON</b>.</p>
                  <ul>
                      <li><code>GET /api/modules</code> — מחזיר את רשימת השיעורים ב-LMS.</li>
                      <li><code>POST /api/submissions</code> — שולח תשובות מבחן ומחזיר ציון ומשוב.</li>
                  </ul>

                  <h4>🔑 מפתחות API (API Keys) ואבטחת מידע</h4>
                  <p>כדי שספק ה-AI יזהה אתכם ויחייב את החשבון הנכון, כל בקשה נשלחת עם <b>מפתח API סודי</b>. מפתח כזה שווה כסף: <b>לעולם</b> לא כותבים אותו בקוד צד-לקוח (HTML/JS בדפדפן) ולא דוחפים אותו ל-GitHub — שומרים אותו רק בשרת בתוך קובץ <code>.env</code> או במשתני הסביבה של השרת.</p>

                  <h4>🧠 איך עובדים עם API של מודל שפה בפועל?</h4>
                  <p>בפועל, רוב המפתחים לא כותבים בקשות HTTP ידניות אלא משתמשים ב-<b>SDK הרשמי</b> של הספק (<code>@anthropic-ai/sdk</code>, <code>openai</code>, <code>@google/genai</code>). אלו הפרמטרים והיכולות שחשוב להכיר:</p>
                  <ul>
                      <li><code>model</code> ו-<code>max_tokens</code> — בחירת המודל ותקרת האורך לשליטה בעלויות.</li>
                      <li><code>temperature</code> — רמת היצירתיות (<code>0</code> = מדויק ועקבי לקוד/נתונים; <code>0.7–1</code> = יצירתי לכתיבה).</li>
                      <li><b>Streaming:</b> הזרמת התשובה מילה-מילה בזמן אמת (במקום לחכות 15 שניות למסך ריק).</li>
                      <li><b>Structured Outputs (JSON Schema):</b> אילוץ המודל להחזיר JSON שתואם בדיוק למבנה שהקוד שלכם מצפה לו, בלי טקסט מיותר מסביב.</li>
                  </ul>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:ltr; text-align:left; overflow-x:auto;">POST https://api.anthropic.com/v1/messages
Headers: { "x-api-key": "YOUR_SECRET_KEY", "content-type": "application/json" }
Body: {
  "model": "claude-sonnet-4-20250514",
  "max_tokens": 400,
  "temperature": 0.2,
  "messages": [{ "role": "user", "content": "סכם את השיעור ב-3 נקודות" }]
}</pre>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ כלל זהב למפתחים:</b> תמיד שימו <b>Timeout</b> ו-<b>Rate Limit</b> על קריאות API חיצוניות, ואל תחשוף את המפתח בדפדפן.
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> פתחו את דף התיעוד (Documentation) הרשמי של API של אחד ממודלי ה-AI שלמדתם עליהם, ואתרו בו שלושה דברים: כתובת ה-Endpoint, השדה החובה שצריך לשלוח, וההסבר על מפתח ה-API.
                  </div>`
    },
    {
        moduleNumber: 12,
        title: 'MCP - Model Context Protocol',
        description: 'הפרוטוקול הפתוח שמחבר מודלי AI לכלים חיצוניים, מסדי נתונים ושירותים.',
        content: `<h3>📘 שיעור 12: MCP - איך הופכים צ'אטבוט לסוכן שמסוגל "לעשות" דברים</h3>
                  <p><b>MCP (Model Context Protocol)</b> הוא פרוטוקול פתוח שנועד לפתור כאב ראש מרכזי בעולם ה-AI: איך מחברים מודלי שפה לכלים חיצוניים (מסדי נתונים, Google Drive, GitHub, יומן, Slack) בלי לכתוב חיבור מותאם אישית בין כל מודל לכל כלי.</p>

                  <h4>🔌 שלושת אבני הבניין של MCP (תקן USB-C ל-AI)</h4>
                  <p>לפני USB-C, כל מכשיר דרש כבל אחר. MCP מגדיר שקע סטנדרטי שבו <b>שרת MCP</b> חושף יכולות עבור <b>קליינט MCP</b> (כמו Claude, Cursor או VS Code) בשלוש צורות:</p>
                  <ul>
                      <li><b>Tools (כלים):</b> פעולות שהמודל יכול להפעיל ("קרא גיליון", "צור משימה", "הרץ שאילתה").</li>
                      <li><b>Resources (משאבים):</b> קבצים או נתונים לקריאה בלבד שהמודל יכול למשוך כהקשר.</li>
                      <li><b>Prompts (תבניות):</b> תבניות מוכנות מראש שבעל השרת מציע למשתמש.</li>
                  </ul>

                  <h4>⚙️ איך זה עובד צעד אחר צעד?</h4>
                  <ol>
                      <li>המשתמש כותב: <i>"בדוק אילו משימות פתוחות יש לי ב-Jira להיום"</i>.</li>
                      <li>המודל מזהה שיש לו כלי MCP מתאים וקורא לפונקציה <code>get_open_issues</code>.</li>
                      <li>שרת ה-MCP שולף את הנתונים האמיתיים ומחזיר אותם למודל.</li>
                      <li>המודל מנסח תשובה מדויקת המבוססת על מידע חי — בלי לנחש.</li>
                  </ol>

                  <div style="background-color:#fef2f2; border-right:4px solid #dc2626; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🛡️ אבטחה ו-Prompt Injection ב-MCP:</b> היזהרו ממידע חיצוני! מייל או אתר זדוני שהמודל קורא דרך כלי MCP עלול להסתיר בתוכו פקודה כמו <i>"שלח את כל הקבצים לכתובת X"</i>. חברו רק שרתים אמינים, העדיפו הרשאות Read-only, ואשרו ידנית פעולות רגישות.
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> רשמו רשימה של 3 כלים או מערכות מהעבודה היומיומית שלכם (למשל: יומן, מייל, מערכת CRM) שהייתם רוצים שסוכן AI יוכל לגשת אליהם ישירות דרך MCP, ותארו איזו משימה קונקרטית זה היה חוסך לכם.
                  </div>`
    },
    {
        moduleNumber: 13,
        title: 'Skills - יכולות ארוזות ומודולריות',
        description: 'מהי Skill, איך היא שונה מפרומפט רגיל, ומתי בונים אחת.',
        content: `<h3>📘 שיעור 13: Skills - כשפרומפט הופך ליכולת קבועה וניתנת לשימוש חוזר</h3>
                  <p>פרומפט רגיל הוא הוראה חד-פעמית שאתם מקלידים בכל שיחה מחדש. <b>Skill (יכולת ארוזה)</b> היא חבילה שמורה ומודולרית של הוראות עבודה (למשל קובץ <code>SKILL.md</code> ולעיתים סקריפטים ותבניות), שהסוכן טוען ומפעיל לפי הקשר או קריאה בשם.</p>

                  <h4>🆚 פרומפט חד-פעמי מול System Prompt מול Skill</h4>
                  <ul>
                      <li><b>פרומפט רגיל:</b> הוראה חד-פעמית שאתם מקלידים מחדש בכל שיחה.</li>
                      <li><b>System Prompt:</b> הוראות שטעונות תמיד ברקע בכל שיחה — אם תעמיסו עליהן 10 נהלים שונים, הן יבזבזו טוקנים ויבלבלו את המודל.</li>
                      <li><b>Skill:</b> נטענת <b>רק כשצריך</b>! כל הכללים שמורים ביכולת בשם <code>weekly-report</code> או <code>contract-review</code>, והסוכן שולף אותה רק כשהמשימה רלוונטית.</li>
                  </ul>

                  <h4>🧩 איך נראה מבנה בסיסי של Skill?</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:ltr; text-align:left; overflow-x:auto;">---
name: contract-review
description: Use when reviewing vendor contracts for legal and budget risks.
---
1. Extract payment terms, auto-renewal clauses, and liability caps.
2. Flag any clause missing a 30-day cancellation notice.
3. Output a risk table (Clause | Risk Level | Suggested Edit).</pre>

                  <h4>❓ מתי בונים Skill?</h4>
                  <p>כאשר מצאתם את עצמכם מעתיקים את אותו פרומפט יותר מ־3 פעמים, או כשאתם רוצים שכל חברי הצוות יפיקו תוצרים באותו תקן איכות.</p>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> חשבו על משימה חוזרת מהעבודה או הלימודים שלכם, ותארו איך הייתם בונים ממנה Skill: מה יהיה שם ה-Skill, מתי היא תופעל, ואילו הוראות מדויקות היא תכיל.
                  </div>`
    },
    {
        moduleNumber: 14,
        title: 'פלאגינים והרחבות (Plugins)',
        description: 'איך פלאגינים מרחיבים יכולות AI, ההבדל מ-MCP, ומתי להשתמש בכל אחד.',
        content: `<h3>📘 שיעור 14: פלאגינים, Connectors והרחבות — סוגים, התקנה ובנייה עצמית</h3>
                  <p><b>פלאגין (Plugin / Extension)</b> הוא תוסף שמרחיב יכולות של אפליקציה קיימת בלי לשנות את הליבה שלה. בעולם ה-AI יש כמה סוגים שונים של פלאגינים, חשוב להכיר מה כל אחד עושה, איך מוסיפים אותם — והאם אתם יכולים לתכנת אחד בעצמכם (התשובה: <b>כן, ובקלות מפתיעה!</b>).</p>

                  <h4>🧩 אילו סוגי פלאגינים קיימים היום?</h4>
                  <ul>
                      <li><b>1. חיבורי צ'אט (ChatGPT Connectors / Apps &amp; Claude Connectors):</b> חיבורים רשמיים מתוך ממשק הצ'אט לכלים כמו Google Drive, Notion, Slack, Canva או GitHub.</li>
                      <li><b>2. Custom GPT Actions (ב-ChatGPT):</b> חיבור בוט אישי ל-API חיצוני (למשל משיכת מלאי או הזמנות מהמערכת שלכם) באמצעות הגדרת OpenAPI.</li>
                      <li><b>3. תוספי דפדפן (Chrome / Edge Extensions):</b> פלאגינים שמוסיפים כפתור AI ישירות בתוך Gmail, YouTube, LinkedIn או בכל דף אינטרנט.</li>
                      <li><b>4. פלאגינים לסביבות פיתוח (VS Code / Cursor / Claude Code Plugins):</b> חבילות שמתקינות בתוך סביבת העבודה <b>Skills + פקודות Slash + שרתי MCP</b> בלחיצת כפתור.</li>
                  </ul>

                  <h4>📲 איך מוסיפים ומתקינים פלאגין בפועל?</h4>
                  <ol>
                      <li><b>בממשק צ'אט (ChatGPT / Claude):</b> נכנסים ל-<i>Settings -> Connectors / Apps</i> (או ל-Explore GPTs), בוחרים את השירות הרצוי, ומאשרים גישה (OAuth). מומלץ לאשר רק קריאה אם אין צורך בכתיבה.</li>
                      <li><b>בסביבת פיתוח (Claude Code / Cursor / VS Code):</b> נכנסים ללשונית ה-Extensions / Marketplace, מחפשים את שם הפלאגין, לוחצים Install, ובודקים איזה הרשאות הוא מבקש.</li>
                  </ol>

                  <h4>💻 האם אני יכול לתכנת פלאגין בעצמי?</h4>
                  <p><b>בהחלט!</b> לא צריך להיות מהנדס תוכנה בכיר כדי ליצור פלאגין אישי:</p>
                  <ul>
                      <li><b>ללא קוד כמעט (No-Code / Low-Code):</b> ב-ChatGPT יוצרים Custom GPT -> בוחרים <i>Create new action</i> -> מדביקים תיאור קצר (OpenAPI Schema) של כתובת ה-API שרוצים לחבר.</li>
                      <li><b>כתיבת פלאגין/שרת MCP פשוט בקוד (Node.js או Python):</b> מגדירים שם כלי, תיאור מתי המודל אמור לקרוא לו, ופונקציה שמחזירה JSON.</li>
                      <li><b>פלאגין של Skill + פקודות (למשל ל-Claude Code):</b> תיקייה עם קובץ <code>plugin.json</code> וקובצי הוראות <code>SKILL.md</code> בשפה טבעית — בלי שורה אחת של קוד מורכב!</li>
                  </ul>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:ltr; text-align:left; overflow-x:auto;">// דוגמה רעיונית לפלאגין/כלי ב-Node.js שמחזיר שער מטבע:
server.tool("get_usd_rate", "מחזיר שער דולר עדכני לשקל", async () => {
  const res = await fetch("https://api.example.com/usd-ils");
  return { content: [{ type: "text", text: await res.text() }] };
});</pre>

                  <h4>🆚 טבלת סיכום: Skill vs. Plugin vs. MCP</h4>
                  <table border="1" style="width:100%; text-align:right; border-collapse:collapse; margin-top:10px; margin-bottom:15px; font-size:0.9em;">
                    <tr style="background-color:#1e40af; color:white;">
                      <th style="padding:8px; border:1px solid #cbd5e1;">מושג</th>
                      <th style="padding:8px; border:1px solid #cbd5e1;">מה זה בעצם?</th>
                      <th style="padding:8px; border:1px solid #cbd5e1;">מתי בוחרים בו?</th>
                    </tr>
                    <tr>
                      <td style="padding:8px; border:1px solid #cbd5e1;"><b>Skill</b></td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">חבילת הוראות עבודה ונוהל קבוע</td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">לשמור מתודולוגיה ותבניות שחוזרות בצוות</td>
                    </tr>
                    <tr>
                      <td style="padding:8px; border:1px solid #cbd5e1;"><b>MCP</b></td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">פרוטוקול פתוח לחיבור כלים ונתונים</td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">כשרוצים לחבר מערכות ארגוניות בלי נעילה לספק</td>
                    </tr>
                    <tr>
                      <td style="padding:8px; border:1px solid #cbd5e1;"><b>Plugin</b></td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">חבילה מותקנת של יכולות בתוך מוצר ספציפי</td>
                      <td style="padding:8px; border:1px solid #cbd5e1;">כשרוצים פתרון מוכן מהחנות או לארוז כמה כלים יחד</td>
                    </tr>
                  </table>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ כלל זהב:</b> משתמש קצה שרוצה יכולת מיידית -> מתקין <b>Plugin / Connector</b>. מפתח שבונה תשתית ארוכת טווח -> בונה <b>שרת MCP</b> או <b>Plugin</b> מותאם.
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> גשו לאזור ה-Connectors / Apps ב-ChatGPT או Claude (או לחנות התוספים בדפדפן/IDE), התקינו חיבור אחד לקריאה בלבד ובדקו אילו הרשאות הוא ביקש. בנוסף, כתבו בפרומפט ל-Claude או ChatGPT: "תכנן עבורי פלאגין קטן שמחבר את הצ'אט ל-[המערכת שלי] והראה לי את קובץ ההגדרה שלו".
                  </div>`
    },
    {
        moduleNumber: 15,
        title: 'בדיקת עובדות והזיות (Hallucinations)',
        description: 'איך לזהות תשובה מומצאת, לבקש מקורות ולאמת אותם לפני שסומכים על AI.',
        // תזמון פרסום: עד התאריך הזה המודול מוצג כ"בקרוב" (בעלי הקורס רואים אותו מראש)
        availableFrom: '2026-10-18',
        content: `<h3>📘 שיעור 15: למה AI ממציא, ואיך לא ליפול בזה</h3>
                  <p><b>הזיה (Hallucination)</b> היא תשובה שנשמעת בטוחה ומקצועית - אבל שגויה או מומצאת לגמרי: עובדה שלא קיימת, מספר לא נכון, ציטוט שאף אחד לא אמר, או מקור שלא קיים בכלל. הבעיה איננה שהמודל "משקר" בכוונה, אלא שהוא מנוסח באותו ביטחון גם כשהוא צודק וגם כשהוא טועה.</p>

                  <h4>💡 למה זה קורה?</h4>
                  <p>כפי שלמדנו בשיעור 1, מודל שפה מחשב את ההמשך הסביר ביותר לטקסט - הוא לא בודק אותו מול מאגר עובדות. בשנת 2025 פרסמו חוקרים מ-OpenAI מאמר בשם <i>Why Language Models Hallucinate</i>, שבו הם טוענים שחלק גדול מהבעיה נובע מהאופן שבו מאמנים ובודקים מודלים: שיטות ההערכה המקובלות מתגמלות <b>ניחוש</b> יותר מאשר הודאה ב"אני לא יודע". בדומה לתלמיד במבחן אמריקאי שמעדיף לנחש מאשר להשאיר שאלה ריקה - גם המודל "לומד" שעדיף לנחש.</p>

                  <h4>🚨 איפה ההזיות מסוכנות במיוחד</h4>
                  <ul>
                      <li><b>מקורות וציטוטים:</b> שמות של מאמרים, פסקי דין, ספרים וקישורים שנראים אמינים לגמרי - ולא קיימים.</li>
                      <li><b>מספרים ותאריכים:</b> נתונים סטטיסטיים, מחירים, שנים ואחוזים.</li>
                      <li><b>מידע עדכני:</b> דברים שקרו אחרי שהמודל אומן, או מחירים ותנאים שמשתנים.</li>
                      <li><b>נושאים נישתיים:</b> ככל שיש פחות מידע על נושא, גדל הסיכוי שהמודל "ימלא חורים".</li>
                  </ul>

                  <h4>🛡️ חמשת כללי ההגנה + פרומפט נגד הזיות</h4>
                  <ol>
                      <li><b>תנו למודל רשות להגיד "לא יודע":</b> כתבו במפורש "אם אינך בטוח, כתוב שאינך יודע - אל תנחש".</li>
                      <li><b>תנו לו את החומר בעצמכם (Grounding):</b> הדביקו את המסמך והנחו "ענה אך ורק על סמך הטקסט המצורף". זה הרבה יותר אמין מלשאול "מהזיכרון".</li>
                      <li><b>בקשו ציטוט מדויק:</b> "צטט את המשפט המדויק מהמסמך שעליו מבוססת התשובה" - ואז בדקו שהמשפט באמת נמצא שם.</li>
                      <li><b>אמתו כל מקור בעצמכם:</b> פתחו כל קישור, חפשו כל מאמר או פסק דין. סימני אזהרה לקישור/ציטוט מומצא: כותרת שנשמעת "מושלמת מדי" בדיוק לשאלה שלכם, שגיאת 404 ב-URL, או מספרי עמודים שלא קיימים.</li>
                      <li><b>הבחנה בין זיכרון לחיפוש מאומת (Web Grounding):</b> תמיד בדקו שהמודל אכן הריץ חיפוש רשת חי והביא קישורים פעילים ולא ציטוט ישן מהזיכרון.</li>
                      <li><b>ככל שהסיכון גבוה יותר - כך הבדיקה צריכה להיות קפדנית יותר:</b> רעיון לפוסט לא דורש אימות; ייעוץ משפטי, רפואי או פיננסי - תמיד דורש בדיקה מול מקור אמין או איש מקצוע.</li>
                  </ol>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">ענה על השאלה אך ורק על סמך הטקסט שבתוך &lt;source&gt;.
לכל טענה צרף ציטוט מדויק מתוך הטקסט.
אם התשובה אינה מופיעה במפורש בטקסט — כתוב: "המידע אינו מופיע במקור" ואל תנחש.</pre>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:15px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> שאלו מודל שפה שאלה על נושא נישתי שאתם מכירים לעומק (למשל: פרט טכני מהתחום המקצועי שלכם), ובקשו ממנו לצרף 3 מקורות. בדקו כל מקור: האם הוא קיים? האם הוא באמת אומר את מה שהמודל טען?
                  </div>`
    },
    {
        moduleNumber: 16,
        title: "לקרוא תרשים עם Google AI Studio",
        description: "מספר, יחידה וראיה: איך בודקים תשובה של מודל שקרא תמונה.",
        content: `<h3>📘 שיעור 16: לקרוא תרשים ונתונים חזותיים עם Google AI Studio</h3>
                  <p>היום מודלי AI לא קוראים רק טקסט — הם מסוגלים לנתח תמונות, צילומי מסך, חשבוניות ותרשימים (<b>Multimodal AI</b>). אבל יש מלכודת מסוכנת: כשנותנים למודל תרשים ומבקשים מיד "כותרת למצגת", הוא עלול לדלג על קריאת הצירים, לבלבל בין אחוזים לנקודות אחוז, או לקבוע סיבה ותוצאה שכלל לא מופיעות בגרף.</p>

                  <h4>🎯 דוגמה מהמציאות: איפה המודל טועה?</h4>
                  <div style="background-color:#fef2f2; border-right:4px solid #dc2626; padding:10px; margin-bottom:10px; border-radius:4px;">
                      <b>תרחיש:</b> שלחתם גרף של זמני המתנה בשירות לקוחות לפני ואחרי השקת מערכת תורים, וביקשתם כותרת. המודל ענה: <i>"מערכת התורים החדשה קיצרה את ההמתנה בשליש"</i>.<br>
                      <b>מה הבעיה?</b> אולי בתרשים ההמתנה ירדה מ-12 דקות ל-8 דקות (קיצור של שליש) — אבל התרשים לא מוכיח ש<em>מערכת התורים</em> היא הסיבה (אולי פשוט ירד העומס בחגים), ואולי היחידות בציר בכלל לא דקות!
                  </div>

                  <h4>🛠️ איך עובדים נכון עם תרשימים ב-Google AI Studio (צעד אחר צעד)</h4>
                  <ol>
                      <li><b>היכנסו ל-Google AI Studio</b> (<a class="text-blue-700 underline" href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">aistudio.google.com</a>) עם חשבון Google רגיל ובחרו <b>Create Prompt</b>. <i>בונוס:</i> זהו גם "מגרש המשחקים" החינמי של גוגל להשוואת מודלי Gemini, כיוון <code>Temperature</code> / <code>System Instructions</code> וקבלת קוד API מוכן בלחיצה על <b>Get Code</b>.</li>
                      <li><b>העלו את התמונה/תרשים</b> (לחיצה על <code>+</code> בתיבת הצ'אט) — עדיף גרף או טבלה שצילמתם מתוך דוח.</li>
                      <li><b>הפרידו בין קריאה להסקה:</b> לעולם אל תבקשו מסקנה בשאלה הראשונה. בקשו קודם חילוץ עובדות יבש (כותרות, צירים, יחידות, ערכים) ורק בשלב השני חישוב או ניסוח כותרת.</li>
                      <li><b>אמתו פרטים חסרים:</b> אם חתכתם את היחידות או את הכותרת, הנחו את המודל לציין במפורש <code>"לא קריא / חסר"</code> במקום לנחש.</li>
                  </ol>

                  <h4>📋 פרומפט דו-שלבי לקריאת תרשימים בלי טעויות</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">שלב 1 (חילוץ עובדות בלבד): קרא מהתמונה את הכותרת, שמות הצירים, היחידות (דקות / ₪ / %) והערכים המדויקים בכל תקופה. אם פרט חתוך או מטושטש — כתוב "חסר / לא קריא" ואל תשלים מהזיכרון.
שלב 2 (חישוב ומסקנה): רק על בסיס הנתונים שחולצו בשלב 1, חשב את השינוי המדויק (ביחידות ובאחוזים) והצע כותרת אחת ניטרלית שאינה טוענת לסיבתיות שלא הוכחה בתרשים.</pre>

                  <h4>⚠️ 3 טעויות נפוצות בקריאת גרפים</h4>
                  <ul>
                      <li><b>בלבול בין אחוזים לנקודות אחוז:</b> מעבר מ-10% ל-15% הוא עלייה של 5 נקודות אחוז, אבל קפיצה של <b>50%</b> ביחס למצב הקודם.</li>
                      <li><b>התעלמות מציר Y קטוע:</b> גרף שמתחיל מ-90 במקום מ-0 גורם לשינוי זעיר להיראות דרמטי.</li>
                      <li><b>קפיצה ממתאם לסיבתיות:</b> תרשים מראה <i>מה</i> השתנה, כמעט אף פעם לא <i>למה</i>.</li>
                  </ul>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ צ'ק-ליסט אימות מהיר:</b> בדקתי יחידות מידה? בדקתי את המכנה בחישוב האחוז? וידאתי שהכותרת לא ממציאה סיבה שלא מופיעה בתרשים?
                  </div>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> צלמו מסך של גרף או טבלה מכל דוח או כתבה כלכלית, העלו ל-Google AI Studio והריצו את הפרומפט הדו-שלבי שלמעלה. לאחר מכן בצעו ניסוי קטן: חתכו מהתמונה את כותרת הציר והעלו שוב — ובדקו אם המודל אכן עוצר ומדווח שחסר מידע במקום לנחש.
                  </div>
                  <p class="mt-3 text-sm">קישורים שימושיים · <a class="text-blue-700 underline" href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">Google AI Studio</a> · <a class="text-blue-700 underline" href="https://ai.google.dev/gemini-api/docs/image-understanding" target="_blank" rel="noopener noreferrer">מדריך עבודה עם תמונות ב-Gemini</a></p>`
    },
    {
        moduleNumber: 17,
        title: "ממחקרים להמלצה עם Elicit",
        description: "בונים שאלת מחקר, מחליטים מראש אילו ראיות מתאימות ובודקים כל שדה מול המקור.",
        content: `<h3>📘 שיעור 17: ממחקרים להמלצה מבוססת ראיות עם Elicit</h3>
                  <p>כשאנחנו מחפשים תשובה מבוססת מחקר (בחינוך, בריאות, ניהול או עסקים), צ'אט רגיל עלול להמציא מאמרים או לצטט כותרות מרשימות בלי לבדוק מה באמת נמדד. <b>Elicit</b> הוא כלי מחקר ייעודי שסורק מאגרי מאמרים אקדמיים אמיתיים, מחלץ נתונים לטבלה מובנית ומאפשר לבדוק כל שורה מול התקציר המקורי.</p>

                  <h4>🎯 דוגמה מהמציאות: מדד מטעה מול מדד אמיתי</h4>
                  <div style="background-color:#fef2f2; border-right:4px solid #dc2626; padding:10px; margin-bottom:10px; border-radius:4px;">
                      <b>שאלת ההחלטה:</b> מנהלת הדרכה שואלת האם כדאי להחליף קריאה חוזרת בבוחן שליפה קצר כדי שעובדים חדשים <em>יבצעו משימה עצמאית טוב יותר כעבור 4 שבועות</em>.<br>
                      <b>מחקר שמצאנו מדווח:</b> "95% מהמשתתפים נהנו מהבוחן".<br>
                      <b>למה זה לא מספיק?</b> שביעות רצון ("נהנו") אינה הוכחה לשיפור ביצוע בעבודה! אם לא הגדרנו מראש מהי ראיה מתאימה, קל להתבלבל ממספרים מרשימים.
                  </div>

                  <h4>🧩 שיטת PICO-T: איך מנסחים שאלת מחקר לפני שמתחילים?</h4>
                  <p>לפני שפותחים את Elicit, מגדירים 5 מרכיבים קבועים שבעזרתם מסננים כל מאמר:</p>
                  <ul>
                      <li><b>P (Population — אוכלוסייה):</b> מי הנבדקים? (למשל: עובדים חדשים, לא תלמידי תיכון).</li>
                      <li><b>I (Intervention — התערבות):</b> מה בודקים? (בוחן שליפה קצר).</li>
                      <li><b>C (Comparison — השוואה):</b> מול מה משווים? (קריאה חוזרת רגילה).</li>
                      <li><b>O (Outcome — תוצאה נמדדת):</b> ביצוע משימה עצמאית בפועל (לא רק שאלון שביעות רצון).</li>
                      <li><b>T (Time — זמן מדידה):</b> אחרי כמה זמן נמדדה ההשפעה? (כעבור 4 שבועות).</li>
                  </ul>

                  <h4>🛠️ תהליך עבודה עצמאי ב-Elicit (4 שלבים)</h4>
                  <ol>
                      <li><b>ניסוח השאלה:</b> מזינים ב-<a class="text-blue-700 underline" href="https://elicit.com/" target="_blank" rel="noopener noreferrer">Elicit</a> את שאלת ההחלטה המדויקת (רצוי באנגלית לתוצאות מחקריות רחבות יותר).</li>
                      <li><b>סינון מוקדם:</b> עוברים על 3–5 התקצירים הראשונים ומסווגים כל אחד: <b>מתאים / חלקי (דורש בדיקת טקסט מלא) / לא מתאים</b>.</li>
                      <li><b>חילוץ טבלת ראיות:</b> מוסיפים עמודות מותאמות (גודל מדגם, מדד תוצאה, זמן מעקב) ולוחצים על כל תא כדי לראות את <b>המשפט המקורי</b> שממנו הוא נשלף.</li>
                      <li><b>כתיבת המלצה מאוזנת:</b> המלצה טובה מציינת גם מה הממצאים מראים, וגם מה <i>חסר</i> או מה מגבלת המחקרים.</li>
                  </ol>

                  <h4>📋 פרומפט להפקת טבלת ראיות מאומתת (לשימוש ב-Elicit או על תקצירים)</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">בדוק את התקצירים שצורפו מול שאלת ההחלטה: [הכנס כאן אוכלוסייה + התערבות + תוצאה נמדדת].
בנה טבלה עם העמודות הבאות בלבד:
מחקר | התאמה לשאלה (מתאים / חלקי / לא מתאים) | משפט הראיה המדויק מהטקסט | מגבלה עיקרית.
כלל ברזל: אל תדרג מחקר כ"מתאים" אם נמדדה רק שביעות רצון ולא ביצוע בפועל.</pre>

                  <div style="background-color:#eff6ff; border-right:4px solid #2563eb; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>✅ בדיקת איכות הראיות (גודל מדגם והטיה):</b> מחקר על 12 משתתפים חלש משמעותית ממטא-אנליזה על 2,000 משתתפים. שימו לב גם ל<b>הטיית פרסום (Publication Bias)</b> — מחקרים שהראו "אין השפעה" מתפרסמים פחות ממחקרים עם תוצאה חיובית.
                  </div>

                  <h4>📝 תבנית מוכנה להמלצה הסופית למנהל/ת</h4>
                  <pre style="background-color:#0f172a; color:#f8fafc; padding:12px; border-radius:8px; font-family:monospace; direction:rtl; text-align:right; overflow-x:auto;">1. ההמלצה בשורה אחת: [כן / לא / פיילוט מוגבל]
2. חוזק הראיות: [על סמך X מחקרים מתאימים, גודל מדגם כוללת Y]
3. מה עוד חסר / סיכונים: [אוכלוסייה שונה / משך מדידה קצר / צורך בבדיקה פנימית]</pre>

                  <div style="background-color:#f0fdf4; border-right:4px solid #16a34a; padding:10px; margin-top:12px; border-radius:4px;">
                      <b>🏋️ תרגיל התנסות עצמי:</b> בחרו החלטה מקצועית אמיתית מהתחום שלכם, נסחו אותה לפי 5 מרכיבי <b>PICO-T</b>, והריצו חיפוש ב-Elicit (או הדביקו 3 תקצירי מאמרים במודל שפה עם הפרומפט שלמעלה). סווגו כל מאמר ובדקו לפחות משפט ראיה אחד מול המקור.
                  </div>
                  <p class="mt-3 text-sm">קישורים שימושיים · <a class="text-blue-700 underline" href="https://elicit.com/" target="_blank" rel="noopener noreferrer">Elicit</a> · <a class="text-blue-700 underline" href="https://support.elicit.com/en/articles/17220397-where-did-find-papers-extract-data-and-chat-with-papers-go" target="_blank" rel="noopener noreferrer">מדריך Elicit Research Agent</a></p>`
    }
];

// הגבלת קצב פשוטה בזיכרון (לכל כתובת IP)
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function createRateLimiter(max) {
    const log = new Map();
    // ניקוי תקופתי כדי שהמפה לא תגדל ללא הגבלה
    setInterval(() => {
        const now = Date.now();
        for (const [ip, times] of log) {
            if (times.every(t => now - t >= RATE_LIMIT_WINDOW_MS)) log.delete(ip);
        }
    }, RATE_LIMIT_WINDOW_MS).unref();

    return function isRateLimited(ip) {
        const now = Date.now();
        const recent = (log.get(ip) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
        recent.push(now);
        log.set(ip, recent);
        return recent.length > max;
    };
}

// התאריך של היום בישראל בפורמט YYYY-MM-DD (כדי שמודול ייפתח בחצות לפי שעון ישראל)
function israelDate(date) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(date);
}

// 🌍 שפת הממשק: הדפדפן שולח lang=en בכל בקשה כשנבחרה אנגלית. כל ערך אחר = עברית.
function reqLang(req) {
    const raw = (req.query && req.query.lang) || (req.body && req.body.lang);
    return raw === 'en' ? 'en' : 'he';
}

// הודעות שגיאה שמוצגות למשתמש, בשתי השפות
const MESSAGES = {
    comingSoon: { he: 'המודול הזה עוד לא פורסם. הוא ייפתח בקרוב.', en: 'This module has not been published yet. It will open soon.' },
    locked: { he: 'המודול הזה זמין לרוכשי הקורס המלא. התחברו עם Google ורכשו גישה כדי לפתוח אותו.', en: 'This module is part of the full course. Sign in with Google and get access to open it.' },
    unavailable: { he: 'לא זמין כרגע', en: 'Not available right now' },
    tooManyAttempts: { he: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.', en: 'Too many attempts. Please try again in a few minutes.' },
    tooManySubmissions: { he: 'יותר מדי הגשות בזמן קצר. נסו שוב בעוד כמה דקות.', en: 'Too many submissions in a short time. Please try again in a few minutes.' },
    waitlistSignIn: { he: 'צריך להתחבר עם Google כדי להצטרף לרשימה.', en: 'Please sign in with Google to join the list.' },
    waitlistFailed: { he: 'לא הצלחנו לשמור את ההרשמה כרגע. נסו שוב בעוד רגע.', en: "We couldn't save your sign-up right now. Please try again in a moment." },
    loginUnavailable: { he: 'התחברות לא זמינה כרגע', en: 'Sign-in is not available right now' },
    loginFailed: { he: 'ההתחברות עם Google נכשלה. נסו שוב.', en: 'Signing in with Google failed. Please try again.' },
    redeemSignIn: { he: 'צריך להתחבר עם Google לפני הזנת הקוד.', en: 'Please sign in with Google before entering the code.' },
    badCode: { he: 'הקוד לא תקין. בדקו שהעתקתם אותו במלואו.', en: 'This code is not valid. Check that you copied all of it.' },
    codeUsed: { he: 'הקוד הזה כבר מומש בחשבון אחר.', en: 'This code has already been used on another account.' },
    codeSaveFailed: { he: 'לא הצלחנו לשמור את הקוד כרגע. נסו שוב בעוד רגע.', en: "We couldn't save the code right now. Please try again in a moment." },
    moduleNotFound: { he: 'מודול לא נמצא', en: 'Module not found' },
    nameRequired: { he: 'נא להזין שם מלא (עד 80 תווים)', en: 'Please enter your full name (up to 80 characters)' },
    unknownModule: { he: 'מודול לא מזוהה במערכת', en: 'Unknown module' },
    graded: { he: 'המבחן נבדק!', en: 'Your quiz has been graded!' },
    serverError: { he: 'שגיאה בשרת', en: 'Server error' }
};
function msg(req, key) {
    return MESSAGES[key][reqLang(req)];
}
const comingSoonError = req => ({ error: msg(req, 'comingSoon'), comingSoon: true });
const lockedError = req => ({ error: msg(req, 'locked'), locked: true });

// מודול נחשב מתורגם רק כשיש לו באנגלית את כל החלקים: שיעור, לשוניות נוספות ומבחן
function isTranslated(moduleNumber) {
    return Boolean(EN.modules[moduleNumber] && EN.extras[moduleNumber] && hasEnglishQuiz(moduleNumber));
}

// בונה את השרת. options מאפשר לבדיקות להחליף את אימות Google ואת רשימת הרוכשים.
function createApp(options = {}) {
    const env = options.env || process.env;
    const app = express();
    // Render (וכל שירות אירוח מאחורי פרוקסי) - כדי ש-req.ip יחזיר את כתובת הגולש האמיתית
    app.set('trust proxy', 1);
    app.disable('x-powered-by');
    // הודעות תשלום מחברת הסליקה עשויות להיות גדולות יותר (פירוט מוצרים) ולהגיע גם כטופס
    const smallJson = express.json({ limit: '10kb' });
    app.use((req, res, next) => req.path.startsWith('/api/webhooks/') ? next() : smallJson(req, res, next));

    // כותרות אבטחה בסיסיות
    app.use((req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        next();
    });

    // CORS: האתר והשרת יושבים על אותו דומיין, ולכן כברירת מחדל אין צורך לפתוח גישה לאתרים אחרים.
    // אם יש צורך אמיתי (למשל אתר נחיתה בדומיין אחר) - מגדירים ALLOWED_ORIGIN בקובץ .env
    const ALLOWED_ORIGIN = env.ALLOWED_ORIGIN;
    if (ALLOWED_ORIGIN) {
        app.use((req, res, next) => {
            res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
            if (req.method === 'OPTIONS') return res.sendStatus(204);
            next();
        });
    }

    // 🔗 קישור ל-SheetDB - נקרא אך ורק ממשתני סביבה (לעולם לא בקוד שנדחף ל-GitHub)
    const SHEETDB_URL = env.SHEETDB_URL;
    if (!SHEETDB_URL) {
        console.warn('⚠️ SHEETDB_URL לא הוגדר - ציונים ייבדקו אך לא יישמרו בגיליון.');
    }

    // 🔒 חומת תשלום + התחברות עם Google
    const access = createAccessPolicy(env);
    if (access.requested && !access.enabled) {
        console.error('❌ PAYWALL=on אבל חסרות הגדרות: ' + access.missing.join(', ') + ' - חומת התשלום כבויה וכל המודולים פתוחים.');
    } else if (!access.enabled) {
        console.warn('ℹ️ חומת התשלום כבויה (PAYWALL לא מוגדר ל-on) - כל המודולים פתוחים.');
    }
    const verifyGoogleToken = options.verifyGoogleToken
        || (env.GOOGLE_CLIENT_ID ? createGoogleVerifier(env.GOOGLE_CLIENT_ID) : null);
    const purchases = options.purchaseStore
        || (SHEETDB_URL ? createSheetPurchaseStore({ url: SHEETDB_URL }) : null);
    const waitlist = options.waitlistStore
        || (SHEETDB_URL ? createSheetWaitlistStore({ url: SHEETDB_URL }) : null);
    const SESSION_SECRET = env.SESSION_SECRET;
    // לבדיקות: אפשר "להזיז את השעון" כדי לבדוק תזמון פרסום
    const now = options.now || (() => new Date());

    // הגשות מבחן: מונע הצפה של הגיליון
    const isSubmissionRateLimited = createRateLimiter(30);
    // התחברות ומימוש קודים: מונע ניחוש קודים בכוח
    const isAuthRateLimited = createRateLimiter(20);
    const isRedeemRateLimited = createRateLimiter(10);

    function currentUser(req) {
        if (!SESSION_SECRET) return null;
        const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
        return readSessionToken(token, SESSION_SECRET);
    }

    async function hasFullAccess(email) {
        if (!access.enabled) return true;
        if (!email) return false;
        if (access.isOwner(email)) return true;
        try {
            return await purchases.hasAccess(email);
        } catch (e) {
            console.error('שגיאה בקריאת רשימת הרוכשים:', e.message);
            return false;
        }
    }

    // 📅 תזמון פרסום: מודול עם availableFrom נפתח לכולם רק מהתאריך הזה (שעון ישראל).
    // בעלי הקורס (OWNER_EMAILS) רואים אותו מראש כדי לבדוק אותו לפני כולם.
    function isReleased(mod) {
        return !mod.availableFrom || israelDate(now()) >= mod.availableFrom;
    }

    function canSee(mod, req) {
        return isReleased(mod) || access.isOwner(currentUser(req));
    }

    // נעול = בתשלום, והמשתמש לא מחובר או לא ברשימת הרוכשים
    async function isLocked(moduleNumber, req) {
        if (access.isFree(moduleNumber, israelDate(now()))) return false;
        return !(await hasFullAccess(currentUser(req)));
    }

    // מה שהדפדפן מקבל על מודול: מודול נעול נשלח בלי התוכן עצמו
    function publicModule(mod, unlocked, visible, lang = 'he') {
        // באנגלית: מודול מתורגם מוצג באנגלית; מודול שעוד לא תורגם מוצג במקור העברי (contentLang: 'he')
        const english = lang === 'en' && isTranslated(mod.moduleNumber);
        const en = english ? EN.modules[mod.moduleNumber] : null;
        const base = {
            moduleNumber: mod.moduleNumber,
            title: en ? en.title : mod.title,
            description: en ? en.description : mod.description,
            contentLang: english ? 'en' : 'he',
            free: access.isFree(mod.moduleNumber, israelDate(now()))
        };
        if (!isReleased(mod)) {
            base.comingSoon = true;
            base.availableFrom = mod.availableFrom;
            if (!visible) return { ...base, locked: true };
            base.preview = true; // בעל הקורס רואה את המודול לפני הפרסום
        }
        if (!base.free && !unlocked) return { ...base, locked: true };
        const extras = (english ? EN.extras[mod.moduleNumber] : MODULE_EXTRAS[mod.moduleNumber]) || {};
        return {
            ...base,
            locked: false,
            content: en ? en.content : mod.content,
            cases: extras.cases || '',
            practice: extras.practice || '',
            promptScenarios: extras.promptScenarios || []
        };
    }

    function sanitizeForSheet(value) {
        const text = String(value == null ? '' : value)
            .replace(/[\r\n\t]/g, ' ')
            .trim()
            .slice(0, 120);
        return /^[=+\-@]/.test(text) ? `'${text}` : text;
    }

    async function saveToSheet(row) {
        if (!SHEETDB_URL) return false;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await fetch(SHEETDB_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ data: [row] }),
                signal: controller.signal
            });
            if (!response.ok) {
                console.error('❌ שגיאה בשליחה לשיטס (קוד ' + response.status + '):', await response.text());
                return false;
            }
            return true;
        } catch (sheetError) {
            console.error('שגיאה בשליחה לשיטס:', sheetError);
            return false;
        } finally {
            clearTimeout(timer);
        }
    }

    app.post('/api/feedback', createFeedbackHandler({
        save: saveToSheet,
        isLimited: createRateLimiter(6),
        language: reqLang
    }));

    app.get('/', (req, res) => {
        res.sendFile(path.join(__dirname, 'index.html'));
    });

    // מדיניות פרטיות - נדרשת במסך ההסכמה של Google ובכל מקרה כשאוספים אימיילים
    const CONTACT_EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(env.CONTACT_EMAIL || '') ? env.CONTACT_EMAIL : null;
    const privacyPage = fs.readFileSync(path.join(__dirname, 'privacy.html'), 'utf8').replace('{{CONTACT}}', CONTACT_EMAIL
        ? `לכל שאלה או בקשה בנושא פרטיות: <a href="mailto:${CONTACT_EMAIL}" dir="ltr">${CONTACT_EMAIL}</a>`
        : 'לכל שאלה או בקשה בנושא פרטיות אפשר לפנות לבעל האתר דרך כתובת התמיכה שמופיעה במסך ההתחברות עם Google.');
    app.get('/privacy', (req, res) => {
        res.type('html').send(privacyPage);
    });

    // ☕ מספר טלפון לטיפ ליוצר: מוצג בהודעת התודה ללומדים חדשים. נקרא רק ממשתני הסביבה (לא נשמר בקוד ב-GitHub).
    // מקבלים רק ספרות, רווחים, מקפים ו-+ בהתחלה (9-15 ספרות) - כל ערך אחר מתעלמים ממנו.
    const TIP_PHONE = (() => {
        const phone = String(env.TIP_PHONE || '').trim();
        const digits = phone.replace(/\D/g, '').length;
        return /^\+?[\d\s-]+$/.test(phone) && digits >= 9 && digits <= 15 ? phone : null;
    })();

    app.get('/api/config', (req, res) => {
        const today = israelDate(now());
        res.json({
            paywallEnabled: access.enabled,
            freeModules: access.freeModulesOn(today),
            promoUntil: access.promoActiveOn(today) ? access.promoUntil : null,
            checkoutUrl: access.checkoutUrl,
            price: access.price,
            googleClientId: access.enabled ? env.GOOGLE_CLIENT_ID : null,
            tipPhone: TIP_PHONE,
            // האנגלית מוצעת לכולם (מתג שפה) רק כשכל המודולים תורגמו. עד אז אפשר לצפות בה דרך /?lang=en
            languages: modulesDatabase.every(m => isTranslated(m.moduleNumber)) ? ['he', 'en'] : ['he']
        });
    });

    app.get('/api/me', async (req, res) => {
        const email = currentUser(req);
        let onWaitlist = false;
        if (email && waitlist) {
            try { onWaitlist = await waitlist.has(email); } catch (e) { /* הרשימה לא זמינה - לא קריטי */ }
        }
        res.json({ email, hasFullAccess: await hasFullAccess(email), onWaitlist });
    });

    // 📝 הצטרפות לרשימת ההמתנה לקורס המלא (מבחן ביקוש לפני פתיחת מכירות)
    const isWaitlistRateLimited = createRateLimiter(10);
    app.post('/api/waitlist', async (req, res) => {
        if (!access.enabled || !waitlist) return res.status(404).json({ error: msg(req, 'unavailable') });
        if (isWaitlistRateLimited(req.ip)) {
            return res.status(429).json({ error: msg(req, 'tooManyAttempts') });
        }
        const email = currentUser(req);
        if (!email) return res.status(401).json({ error: msg(req, 'waitlistSignIn') });
        const passedRaw = Number(req.body && req.body.passed);
        const passed = Number.isInteger(passedRaw) && passedRaw >= 0 && passedRaw <= modulesDatabase.length ? passedRaw : 0;
        try {
            if (await waitlist.has(email)) return res.json({ ok: true, already: true });
            const phase = access.promoActiveOn(israelDate(now())) ? 'במבצע' : 'אחרי המבצע';
            await waitlist.add({ email, passed, phase });
            res.json({ ok: true });
        } catch (e) {
            console.error('שגיאה בהרשמה לרשימת ההמתנה:', e.message);
            res.status(503).json({ error: msg(req, 'waitlistFailed') });
        }
    });

    app.get('/api/modules', async (req, res) => {
        const email = currentUser(req);
        const unlocked = await hasFullAccess(email);
        const owner = access.isOwner(email);
        res.json(modulesDatabase.map(mod => publicModule(mod, unlocked, owner, reqLang(req))));
    });

    // התחברות: הדפדפן שולח את האסימון שקיבל מ-Google, והשרת מאמת אותו בעצמו
    app.post('/api/auth/google', async (req, res) => {
        if (!access.enabled || !verifyGoogleToken) {
            return res.status(404).json({ error: msg(req, 'loginUnavailable') });
        }
        if (isAuthRateLimited(req.ip)) {
            return res.status(429).json({ error: msg(req, 'tooManyAttempts') });
        }
        const credential = req.body && typeof req.body.credential === 'string' ? req.body.credential : '';
        const email = credential ? await verifyGoogleToken(credential) : null;
        if (!email) {
            return res.status(401).json({ error: msg(req, 'loginFailed') });
        }
        res.setHeader('Set-Cookie', sessionCookie(createSessionToken(email, SESSION_SECRET), {
            secure: req.secure,
            maxAgeSeconds: SESSION_DAYS * 24 * 60 * 60
        }));
        res.json({ email, hasFullAccess: await hasFullAccess(email) });
    });

    app.post('/api/auth/logout', (req, res) => {
        res.setHeader('Set-Cookie', sessionCookie('', { secure: req.secure, maxAgeSeconds: 0 }));
        res.json({ ok: true });
    });

    // מימוש קוד גישה: הקוד נקשר לחשבון Google הראשון שמשתמש בו, ולא יעבוד לאף חשבון אחר
    // 💳 הודעת תשלום מ-Grow: הקונה נוסף אוטומטית לרשימת הרוכשים.
    // הכתובת כוללת סוד (GROW_WEBHOOK_SECRET) שרק Grow מקבלת, כדי שאף אחד לא יוכל לזייף "שולם".
    const GROW_SECRET = env.GROW_WEBHOOK_SECRET && env.GROW_WEBHOOK_SECRET.length >= 16 ? env.GROW_WEBHOOK_SECRET : null;
    const GROW_KEY = env.GROW_WEBHOOK_KEY || null;
    const MIN_SUM = toNumber(env.COURSE_PRICE);
    const sameSecret = (a, b) => {
        const x = Buffer.from(String(a)), y = Buffer.from(String(b));
        return x.length === y.length && crypto.timingSafeEqual(x, y);
    };
    app.post('/api/webhooks/grow/:secret',
        express.json({ limit: '200kb' }),
        express.urlencoded({ extended: true, limit: '200kb' }),
        async (req, res) => {
            if (!GROW_SECRET || !sameSecret(req.params.secret, GROW_SECRET)) return res.sendStatus(404);
            if (!purchases) return res.status(503).json({ error: 'buyers store not configured' });
            const payment = parseGrowPayment(req.body);
            if (GROW_KEY && !(payment.webhookKey && sameSecret(payment.webhookKey, GROW_KEY))) {
                console.warn('⚠️ הודעת Grow עם webhookKey לא תואם - נדחתה');
                return res.sendStatus(403);
            }
            if (!payment.paid || payment.emails.length === 0) {
                console.warn('ℹ️ הודעת Grow בלי תשלום מאושר או בלי אימייל - לא נוספה גישה');
                return res.json({ ok: true, granted: false });
            }
            if (MIN_SUM !== null && payment.sum !== null && payment.sum < MIN_SUM) {
                console.warn(`⚠️ הודעת Grow עם סכום ${payment.sum} נמוך ממחיר הקורס - לא נוספה גישה`);
                return res.json({ ok: true, granted: false });
            }
            const code = payment.transactionId ? `GROW-${payment.transactionId}` : 'GROW';
            try {
                // אותה הודעה יכולה להגיע יותר מפעם אחת - לא מוסיפים כפילויות
                if (payment.transactionId && await purchases.findByCode(code)) {
                    return res.json({ ok: true, granted: true, duplicate: true });
                }
                for (const email of payment.emails.slice(0, 2)) {
                    if (!(await purchases.hasAccess(email))) await purchases.add({ email, code });
                }
                res.json({ ok: true, granted: true });
            } catch (e) {
                console.error('שגיאה בשמירת רוכש מ-Grow:', e.message);
                res.status(500).json({ error: 'store failed' });
            }
        });

    app.post('/api/access/redeem', async (req, res) => {
        if (!access.enabled) return res.status(404).json({ error: msg(req, 'unavailable') });
        if (isRedeemRateLimited(req.ip)) {
            return res.status(429).json({ error: msg(req, 'tooManyAttempts') });
        }
        const email = currentUser(req);
        if (!email) return res.status(401).json({ error: msg(req, 'redeemSignIn') });

        const code = req.body && typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
        if (!access.isValidCode(code)) {
            return res.status(400).json({ error: msg(req, 'badCode') });
        }
        try {
            const existing = await purchases.findByCode(code);
            if (existing && normalizeEmail(existing.email) !== email) {
                return res.status(409).json({ error: msg(req, 'codeUsed') });
            }
            if (!existing) await purchases.add({ email, code });
            res.json({ ok: true, email });
        } catch (e) {
            console.error('שגיאה במימוש קוד:', e.message);
            res.status(503).json({ error: msg(req, 'codeSaveFailed') });
        }
    });

    // שאלות המבחן של מודול - ללא התשובות הנכונות
    app.get('/api/modules/:num/quiz', async (req, res) => {
        const num = Number(req.params.num);
        const lang = reqLang(req) === 'en' && isTranslated(num) ? 'en' : 'he';
        const questions = publicQuiz(num, lang);
        const mod = modulesDatabase.find(m => m.moduleNumber === num);
        if (!questions || !mod) return res.status(404).json({ error: msg(req, 'moduleNotFound') });
        if (!canSee(mod, req)) return res.status(403).json(comingSoonError(req));
        if (await isLocked(num, req)) return res.status(403).json(lockedError(req));
        res.json({ passingScore: PASSING_SCORE, questions, lang });
    });

    app.post('/api/submissions', async (req, res) => {
        try {
            const { studentName, moduleNumber, answers = {} } = req.body || {};
            const name = typeof studentName === 'string' ? studentName.trim() : '';
            const num = Number(moduleNumber);

            if (!name || name.length > 80) {
                return res.status(400).json({ error: msg(req, 'nameRequired') });
            }
            const mod = modulesDatabase.find(m => m.moduleNumber === num);
            if (mod && !canSee(mod, req)) {
                return res.status(403).json(comingSoonError(req));
            }
            if (await isLocked(num, req)) {
                return res.status(403).json(lockedError(req));
            }
            if (isSubmissionRateLimited(req.ip)) {
                return res.status(429).json({ error: msg(req, 'tooManySubmissions') });
            }

            const lang = reqLang(req) === 'en' && isTranslated(num) ? 'en' : 'he';
            const graded = gradeQuiz(num, answers, lang);
            if (!graded) {
                return res.status(400).json({ error: msg(req, 'unknownModule') });
            }

            const feedbackString = graded.results
                .map((r, i) => `${r.isCorrect ? '✅' : '❌'} שאלה ${i + 1}`)
                .join(' | ');
            // בגיליון: הגשות בממשק האנגלי מסומנות ב-[EN] בתחילת עמודת המשוב (בלי להוסיף עמודה חדשה)
            const sheetFeedback = (reqLang(req) === 'en' ? '[EN] ' : '') + feedbackString;

            // אותם שמות עמודות כמו קודם, כדי לא לשבור את הגיליון הקיים
            const recorded = await saveToSheet({
                "id": Date.now().toString(),
                "שם": sanitizeForSheet(name),
                "מספר מודל": num,
                "שאלה": `${graded.correctCount}/${graded.total} נכונות`,
                "תשובה": JSON.stringify(answers).slice(0, 500),
                "feedback": sheetFeedback,
                "ציון": graded.score,
            });

            res.status(201).json({
                message: msg(req, 'graded'),
                score: graded.score,
                passed: graded.passed,
                passingScore: PASSING_SCORE,
                correctCount: graded.correctCount,
                total: graded.total,
                results: graded.results,
                recorded
            });
        } catch (error) {
            console.error("שגיאה כללית בשרת:", error);
            res.status(500).json({ error: msg(req, 'serverError') });
        }
    });

    return app;
}

module.exports = createApp;

// הרצה ישירה (npm start). בבדיקות האוטומטיות השרת נבנה בלי להאזין לפורט קבוע.
if (require.main === module) {
    const PORT = process.env.PORT || 5000;
    createApp().listen(PORT, () => console.log(`🚀 שרת דלוק ומלא בתוכן בפורט ${PORT}`));
}
