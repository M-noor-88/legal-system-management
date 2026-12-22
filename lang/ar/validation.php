<?php

/*
|--------------------------------------------------------------------------
| رسائل التحقق من المدخلات — العربية
|--------------------------------------------------------------------------
|
| APP_LOCALE و APP_FALLBACK_LOCALE كلاهما `ar`، ولا يوجد أي نداء `__()` في
| كود التطبيق — كل النصوص الأخرى مكتوبة بالعربية مباشرة. لذلك هذا الملف هو
| المصدر الوحيد لرسائل التحقق في النظام كلّه: بدونه تعرض كل النماذج مفاتيح
| خامّة مثل `validation.required` بدل رسالة يفهمها المستخدم.
|
| ثلاثة أقسام، والترتيب بينها مقصود:
|   1. الرسائل العامة  — قالب لكل قاعدة، فيه :attribute.
|   2. custom          — رسالة خاصة لحقل بعينه، تتقدّم على العامة. تُستعمل حين
|                        تكون الرسالة العامة صحيحة لكنها لا تُخبر المستخدم بما
|                        يجب فعله (كل قواعد regex، وكل required_if).
|   3. attributes      — الاسم العربي للحقل كما يقرؤه المستخدم في الشاشة.
|
| ⚠️ صيغة الرسائل تبدأ بـ«حقل» عمداً بدل استعمال :attribute مباشرة: العربية
| تُطابق في التذكير والتأنيث، و«المدينة مطلوب» خطأ نحوي بينما «حقل المدينة
| مطلوب» صحيح مع كل الحقول بلا استثناء.
|
| ⚠️ قائمة attributes عامة على مستوى النظام، لا لكل نموذج على حدة (لارافل لا
| يدعم ذلك خارج FormRequest). لذا يحمل الحقل المشترك تسمية عامة تصلح في كل
| موضع: `name` = «الاسم» لا «الاسم الكامل».
|
*/

return [

    /*
    |--------------------------------------------------------------------------
    | الرسائل العامة
    |--------------------------------------------------------------------------
    | مطابقة لكامل قائمة قواعد لارافل 12، لا للقواعد المستعملة اليوم فقط —
    | أي قاعدة تُضاف مستقبلاً تجد رسالتها جاهزة بدل أن تظهر كمفتاح خام.
    */

    'accepted' => 'يجب قبول :attribute.',
    'accepted_if' => 'يجب قبول :attribute عندما تكون قيمة :other هي :value.',
    'active_url' => 'حقل :attribute يجب أن يكون رابطاً صحيحاً.',
    'after' => 'حقل :attribute يجب أن يكون تاريخاً بعد :date.',
    'after_or_equal' => 'حقل :attribute يجب أن يكون تاريخ :date أو بعده.',
    'alpha' => 'حقل :attribute يجب أن يحتوي على حروف فقط.',
    'alpha_dash' => 'حقل :attribute يجب أن يحتوي على حروف وأرقام وشرطات فقط.',
    'alpha_num' => 'حقل :attribute يجب أن يحتوي على حروف وأرقام فقط.',
    'any_of' => 'القيمة المدخلة في حقل :attribute غير صحيحة.',
    'array' => 'حقل :attribute يجب أن يكون قائمة.',
    'ascii' => 'حقل :attribute يجب أن يحتوي على حروف وأرقام ورموز إنجليزية فقط.',
    'before' => 'حقل :attribute يجب أن يكون تاريخاً قبل :date.',
    'before_or_equal' => 'حقل :attribute يجب أن يكون تاريخ :date أو قبله.',
    'between' => [
        'array' => 'حقل :attribute يجب أن يحتوي على عدد عناصر بين :min و :max.',
        'file' => 'حجم :attribute يجب أن يكون بين :min و :max كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب أن تكون بين :min و :max.',
        'string' => 'عدد أحرف :attribute يجب أن يكون بين :min و :max حرفاً.',
    ],
    'boolean' => 'حقل :attribute يجب أن يكون «نعم» أو «لا».',
    'can' => 'حقل :attribute يحتوي على قيمة غير مصرّح بها.',
    'confirmed' => 'تأكيد :attribute غير مطابق.',
    'contains' => 'حقل :attribute تنقصه قيمة مطلوبة.',
    'current_password' => 'كلمة المرور الحالية غير صحيحة.',
    'date' => 'حقل :attribute يجب أن يكون تاريخاً صحيحاً.',
    'date_equals' => 'حقل :attribute يجب أن يساوي تاريخ :date.',
    'date_format' => 'حقل :attribute لا يطابق الصيغة :format.',
    'decimal' => 'حقل :attribute يجب أن يحتوي على :decimal خانات عشرية.',
    'declined' => 'يجب رفض :attribute.',
    'declined_if' => 'يجب رفض :attribute عندما تكون قيمة :other هي :value.',
    'different' => 'حقل :attribute و :other يجب أن يكونا مختلفين.',
    'digits' => 'حقل :attribute يجب أن يتكوّن من :digits أرقام.',
    'digits_between' => 'عدد أرقام :attribute يجب أن يكون بين :min و :max.',
    'dimensions' => 'أبعاد صورة :attribute غير صالحة.',
    'distinct' => 'حقل :attribute يحتوي على قيمة مكرّرة.',
    'doesnt_contain' => 'حقل :attribute يجب ألّا يحتوي على أيٍّ من: :values.',
    'doesnt_end_with' => 'حقل :attribute يجب ألّا ينتهي بأيٍّ من: :values.',
    'doesnt_start_with' => 'حقل :attribute يجب ألّا يبدأ بأيٍّ من: :values.',
    'email' => 'حقل :attribute يجب أن يكون بريداً إلكترونياً صحيحاً.',
    'encoding' => 'ترميز حقل :attribute يجب أن يكون :encoding.',
    'ends_with' => 'حقل :attribute يجب أن ينتهي بأحد التالي: :values.',
    'enum' => 'القيمة المختارة في حقل :attribute غير صحيحة.',
    'exists' => 'القيمة المختارة في حقل :attribute غير موجودة.',
    'extensions' => 'امتداد :attribute يجب أن يكون أحد التالي: :values.',
    'file' => 'حقل :attribute يجب أن يكون ملفاً.',
    'filled' => 'حقل :attribute لا يمكن أن يكون فارغاً.',
    'gt' => [
        'array' => 'حقل :attribute يجب أن يحتوي على أكثر من :value عنصراً.',
        'file' => 'حجم :attribute يجب أن يكون أكبر من :value كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب أن تكون أكبر من :value.',
        'string' => 'عدد أحرف :attribute يجب أن يكون أكثر من :value حرفاً.',
    ],
    'gte' => [
        'array' => 'حقل :attribute يجب أن يحتوي على :value عنصراً أو أكثر.',
        'file' => 'حجم :attribute يجب ألّا يقل عن :value كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب ألّا تقل عن :value.',
        'string' => 'عدد أحرف :attribute يجب ألّا يقل عن :value حرفاً.',
    ],
    'hex_color' => 'حقل :attribute يجب أن يكون لوناً بصيغة سداسية عشرية صحيحة.',
    'image' => 'حقل :attribute يجب أن يكون صورة.',
    'in' => 'القيمة المختارة في حقل :attribute غير صحيحة.',
    'in_array' => 'حقل :attribute يجب أن يكون موجوداً ضمن :other.',
    'in_array_keys' => 'حقل :attribute يجب أن يحتوي على أحد المفاتيح التالية: :values.',
    'integer' => 'حقل :attribute يجب أن يكون رقماً صحيحاً.',
    'ip' => 'حقل :attribute يجب أن يكون عنوان IP صحيحاً.',
    'ipv4' => 'حقل :attribute يجب أن يكون عنوان IPv4 صحيحاً.',
    'ipv6' => 'حقل :attribute يجب أن يكون عنوان IPv6 صحيحاً.',
    'json' => 'حقل :attribute يجب أن يكون نص JSON صحيحاً.',
    'list' => 'حقل :attribute يجب أن يكون قائمة.',
    'lowercase' => 'حقل :attribute يجب أن يكون بحروف صغيرة.',
    'lt' => [
        'array' => 'حقل :attribute يجب أن يحتوي على أقل من :value عنصراً.',
        'file' => 'حجم :attribute يجب أن يكون أصغر من :value كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب أن تكون أصغر من :value.',
        'string' => 'عدد أحرف :attribute يجب أن يكون أقل من :value حرفاً.',
    ],
    'lte' => [
        'array' => 'حقل :attribute يجب ألّا يحتوي على أكثر من :value عنصراً.',
        'file' => 'حجم :attribute يجب ألّا يزيد عن :value كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب ألّا تزيد عن :value.',
        'string' => 'عدد أحرف :attribute يجب ألّا يزيد عن :value حرفاً.',
    ],
    'mac_address' => 'حقل :attribute يجب أن يكون عنوان MAC صحيحاً.',
    'max' => [
        'array' => 'حقل :attribute يجب ألّا يحتوي على أكثر من :max عنصراً.',
        'file' => 'حجم :attribute يجب ألّا يزيد عن :max كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب ألّا تزيد عن :max.',
        'string' => 'حقل :attribute يجب ألّا يزيد عن :max حرفاً.',
    ],
    'max_digits' => 'حقل :attribute يجب ألّا يزيد عن :max رقماً.',
    'mimes' => 'حقل :attribute يجب أن يكون ملفاً من نوع: :values.',
    'mimetypes' => 'حقل :attribute يجب أن يكون ملفاً من نوع: :values.',
    'min' => [
        'array' => 'حقل :attribute يجب أن يحتوي على :min عنصراً على الأقل.',
        'file' => 'حجم :attribute يجب ألّا يقل عن :min كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب ألّا تقل عن :min.',
        'string' => 'حقل :attribute يجب ألّا يقل عن :min أحرف.',
    ],
    'min_digits' => 'حقل :attribute يجب أن يحتوي على :min أرقام على الأقل.',
    'missing' => 'حقل :attribute يجب ألّا يُرسل.',
    'missing_if' => 'حقل :attribute يجب ألّا يُرسل عندما تكون قيمة :other هي :value.',
    'missing_unless' => 'حقل :attribute يجب ألّا يُرسل إلّا إذا كانت قيمة :other هي :value.',
    'missing_with' => 'حقل :attribute يجب ألّا يُرسل مع وجود :values.',
    'missing_with_all' => 'حقل :attribute يجب ألّا يُرسل مع وجود :values.',
    'multiple_of' => 'قيمة :attribute يجب أن تكون من مضاعفات :value.',
    'not_in' => 'القيمة المختارة في حقل :attribute غير صحيحة.',
    'not_regex' => 'صيغة حقل :attribute غير صحيحة.',
    'numeric' => 'حقل :attribute يجب أن يكون رقماً.',
    'password' => [
        'letters' => 'حقل :attribute يجب أن يحتوي على حرف واحد على الأقل.',
        'mixed' => 'حقل :attribute يجب أن يحتوي على حرف كبير وحرف صغير على الأقل.',
        'numbers' => 'حقل :attribute يجب أن يحتوي على رقم واحد على الأقل.',
        'symbols' => 'حقل :attribute يجب أن يحتوي على رمز واحد على الأقل.',
        'uncompromised' => 'ظهرت قيمة :attribute في تسريب بيانات معروف. الرجاء اختيار قيمة أخرى.',
    ],
    'present' => 'حقل :attribute يجب أن يُرسل.',
    'present_if' => 'حقل :attribute يجب أن يُرسل عندما تكون قيمة :other هي :value.',
    'present_unless' => 'حقل :attribute يجب أن يُرسل إلّا إذا كانت قيمة :other هي :value.',
    'present_with' => 'حقل :attribute يجب أن يُرسل مع وجود :values.',
    'present_with_all' => 'حقل :attribute يجب أن يُرسل مع وجود :values.',
    'prohibited' => 'حقل :attribute غير مسموح به.',
    'prohibited_if' => 'حقل :attribute غير مسموح به عندما تكون قيمة :other هي :value.',
    'prohibited_if_accepted' => 'حقل :attribute غير مسموح به عند قبول :other.',
    'prohibited_if_declined' => 'حقل :attribute غير مسموح به عند رفض :other.',
    'prohibited_unless' => 'حقل :attribute غير مسموح به إلّا إذا كانت قيمة :other ضمن :values.',
    'prohibits' => 'حقل :attribute يمنع إرسال :other.',
    'regex' => 'صيغة حقل :attribute غير صحيحة.',
    'required' => 'حقل :attribute مطلوب.',
    'required_array_keys' => 'حقل :attribute يجب أن يحتوي على: :values.',
    'required_if' => 'حقل :attribute مطلوب عندما تكون قيمة :other هي :value.',
    'required_if_accepted' => 'حقل :attribute مطلوب عند قبول :other.',
    'required_if_declined' => 'حقل :attribute مطلوب عند رفض :other.',
    'required_unless' => 'حقل :attribute مطلوب إلّا إذا كانت قيمة :other ضمن :values.',
    'required_with' => 'حقل :attribute مطلوب عند إدخال :values.',
    'required_with_all' => 'حقل :attribute مطلوب عند إدخال :values.',
    'required_without' => 'حقل :attribute مطلوب عند عدم إدخال :values.',
    'required_without_all' => 'حقل :attribute مطلوب عند عدم إدخال أيٍّ من :values.',
    'same' => 'حقل :attribute يجب أن يطابق :other.',
    'size' => [
        'array' => 'حقل :attribute يجب أن يحتوي على :size عنصراً.',
        'file' => 'حجم :attribute يجب أن يكون :size كيلوبايت.',
        'numeric' => 'قيمة :attribute يجب أن تكون :size.',
        'string' => 'حقل :attribute يجب أن يتكوّن من :size حرفاً.',
    ],
    'starts_with' => 'حقل :attribute يجب أن يبدأ بأحد التالي: :values.',
    'string' => 'حقل :attribute يجب أن يكون نصاً.',
    'timezone' => 'حقل :attribute يجب أن يكون منطقة زمنية صحيحة.',
    'unique' => 'قيمة :attribute مستخدمة من قبل.',
    'uploaded' => 'تعذّر رفع :attribute. تأكّد من حجم الملف ثم أعد المحاولة.',
    'uppercase' => 'حقل :attribute يجب أن يكون بحروف كبيرة.',
    'url' => 'حقل :attribute يجب أن يكون رابطاً صحيحاً.',
    'ulid' => 'قيمة :attribute غير صالحة.',
    'uuid' => 'قيمة :attribute غير صالحة.',

    /*
    |--------------------------------------------------------------------------
    | رسائل خاصة بحقول بعينها
    |--------------------------------------------------------------------------
    | هنا فقط الحقول التي لا تكفي فيها الرسالة العامة — لا مكان لتكرار ما سبق.
    |
    | • regex: «صيغة رقم الهوية الوطنية غير صحيحة» لا تخبر المستخدم بالصيغة
    |   المطلوبة، فلا يعرف كيف يصحّح إدخاله. الرسالة الخاصة تصف الشرط نفسه.
    | • required_if: الرسالة العامة تطبع :value كما هو في القاعدة (`individual`
    |   / `company`) — قيمة إنجليزية داخلية لا يراها المستخدم في أي شاشة.
    */

    'custom' => [

        'najiz_url' => [
            'url' => 'رابط القضية في ناجز يجب أن يكون رابطاً آمناً يبدأ بـ https://',
        ],

        'national_id' => [
            'regex' => 'رقم الهوية الوطنية يجب أن يتكوّن من 10 أرقام ويبدأ بالرقم 1 أو 2.',
            'required_if' => 'رقم الهوية الوطنية مطلوب عندما يكون نوع العميل «فرد».',
        ],

        'company_name' => [
            'required_if' => 'الاسم التجاري للشركة مطلوب عندما يكون نوع العميل «شركة».',
        ],

        'tax_number' => [
            'regex' => 'الرقم الضريبي يجب أن يتكوّن من 15 رقماً.',
            'required_if' => 'الرقم الضريبي مطلوب عندما يكون نوع العميل «شركة».',
        ],

        'phone' => [
            'regex' => 'رقم الجوال يجب أن يتكوّن من 9 إلى 15 رقماً، ويمكن أن يبدأ بعلامة +.',
        ],

        'bank_iban' => [
            'regex' => 'رقم الآيبان يجب أن يبدأ بـ SA يتبعه 22 رقماً.',
        ],

        'key' => [
            'regex' => 'المُعرّف يجب أن يبدأ بحرف إنجليزي صغير، ويتكوّن من حروف إنجليزية صغيرة أو أرقام أو شرطة سفلية (_) فقط.',
        ],

        // «حسابي»: الرسالة العامة تقول «حقل كلمة المرور و كلمة المرور الحالية…».
        'password' => [
            'different' => 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.',
        ],

        // يُفرض بـ Rule::requiredIf، فتصدر عنه قاعدة `required` لا `required_if`.
        'portal_password' => [
            'required' => 'كلمة مرور البوابة مطلوبة عند تفعيل دخول العميل إلى البوابة.',
        ],

        // محضر الجلسة: كلاهما بـ Rule::requiredIf. الصيغة الافتراضية تطبع :format
        // بحروف لاتينية (Y-m-d)، فتُكتب هنا بالعربية.
        'next_hearing_at' => [
            'required'    => 'تاريخ الجلسة التالية مطلوب عندما تكون النتيجة «تأجيل».',
            'date_format' => 'تاريخ الجلسة التالية غير صحيح — اختره من التقويم.',
        ],
        'next_time' => [
            'required'    => 'وقت الجلسة التالية مطلوب لجدولتها الآن.',
            'date_format' => 'وقت الجلسة التالية غير صحيح — اكتبه بالساعة والدقيقة.',
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | أسماء الحقول
    |--------------------------------------------------------------------------
    | التسمية العربية لكل حقل يمرّ على التحقق في النظام، مطابقة لما يقرؤه
    | المستخدم فوق الحقل في الشاشة. أي حقل جديد يُضاف إلى قاعدة تحقق يُضاف له
    | سطر هنا — وإلّا ظهر اسم العمود الإنجليزي داخل الرسالة العربية.
    */

    'attributes' => [

        // ── العميل والشركة ────────────────────────────────────────────────
        'name' => 'الاسم',
        'type' => 'النوع',
        'national_id' => 'رقم الهوية الوطنية',
        'company_name' => 'الاسم التجاري للشركة',
        'commercial_reg' => 'رقم السجل التجاري',
        'tax_number' => 'الرقم الضريبي',
        'authorized_person' => 'المفوَّض بالتوقيع',
        'phone' => 'رقم الجوال',
        'email' => 'البريد الإلكتروني',
        'city' => 'المدينة',
        'address' => 'العنوان',
        'status' => 'الحالة',
        'portal_active' => 'تفعيل بوابة العميل',
        'portal_password' => 'كلمة مرور البوابة',
        'client_id' => 'العميل',
        'contact_id' => 'الممثل',
        'position' => 'المنصب',
        'is_primary' => 'الممثل الرئيسي',

        // ── القضية والأطراف ───────────────────────────────────────────────
        'case_id' => 'القضية',
        'subject' => 'الموضوع',
        'description' => 'الوصف',
        'client_role' => 'صفة الموكّل',
        'role_in_case' => 'الدور في القضية',
        'role_in_team' => 'الدور في الفريق',
        'lawyer_id' => 'المحامي المسؤول',
        'lawyer_name' => 'اسم محامي الطرف',
        'court_id' => 'المحكمة',
        'court_division' => 'الدائرة القضائية',
        // «تاريخ القيد» — the one name for this date on every screen (LIT-18).
        'filed_at' => 'تاريخ القيد',
        'najiz_case_number' => 'رقم القضية في ناجز',
        'najiz_url' => 'رابط القضية في ناجز',
        'transfer_open_work' => 'نقل العمل المفتوح إلى المحامي الجديد',
        'outcome' => 'نتيجة القضية',
        // The audit trail names the case's own columns by these labels too.
        'case_number' => 'رقم القضية',
        'closing_note' => 'ملاحظة الإغلاق',
        'closed_at' => 'تاريخ الإغلاق',
        // The case form's opponent — written as a party, never a case column.
        'opponent_name' => 'اسم الخصم',
        'opponent_type' => 'نوع الخصم',
        'opponent_lawyer_name' => 'محامي الخصم',
        'opponent_phone' => 'هاتف الخصم',
        'note' => 'الملاحظة',
        'notes' => 'الملاحظات',
        'content' => 'المحتوى',
        'reason' => 'السبب',

        // ── الجلسة ────────────────────────────────────────────────────────
        'scheduled_at' => 'تاريخ ووقت الجلسة',
        'result' => 'نتيجة الجلسة',
        'proceedings' => 'وقائع الجلسة',
        'court_decision' => 'قرار المحكمة',
        'next_action' => 'الإجراء التالي',
        'next_hearing_at' => 'تاريخ الجلسة التالية',
        'next_time' => 'وقت الجلسة التالية',
        'next_type' => 'نوع الجلسة التالية',
        'schedule_next' => 'جدولة الجلسة التالية الآن',
        'create_task' => 'إنشاء مهمة بالإجراء التالي',
        'client_attendance' => 'حضور الموكّل',

        // ── المهمة ────────────────────────────────────────────────────────
        'title' => 'العنوان',
        'assigned_to' => 'المُسند إليه',
        'priority' => 'الأولوية',
        'due_date' => 'تاريخ الاستحقاق',
        'due_at' => 'تاريخ الاستحقاق',
        'progress' => 'نسبة الإنجاز',
        'reminder_days' => 'مهلة التنبيه (أيام)',

        // ── المستندات ─────────────────────────────────────────────────────
        'file' => 'الملف',
        'logo' => 'شعار المكتب',
        'is_shared' => 'المشاركة مع العميل',
        'is_internal' => 'ملاحظة داخلية',
        'body' => 'نص التعليق',

        // ── المالية ───────────────────────────────────────────────────────
        'contract_id' => 'عقد الأتعاب',
        'invoice_id' => 'الفاتورة',
        'installment_id' => 'الدفعة',
        'installments_count' => 'عدد الدفعات',
        'amount' => 'المبلغ',
        'amount_collected' => 'المبلغ المحصّل',
        'tax_inclusive' => 'شمول الضريبة',
        'payment_method' => 'طريقة السداد',
        'reference_number' => 'رقم العملية / المرجع',
        'issued_at' => 'تاريخ الإصدار',
        'paid_at' => 'تاريخ السداد',
        'start_date' => 'تاريخ البدء',
        'end_date' => 'تاريخ الانتهاء',
        'terms' => 'الشروط والبنود',
        'items' => 'بنود الفاتورة',
        'items.*.description' => 'وصف البند',
        'items.*.quantity' => 'كمية البند',
        'items.*.unit_price' => 'سعر وحدة البند',

        // ── الإدارة القانونية للشركات ─────────────────────────────────────
        'legal_request_id' => 'الطلب القانوني المرتبط',
        'advisory_contract_id' => 'العقد المرتبط',
        'contract_title' => 'اسم العقد',
        'contract_counterparty' => 'الطرف الآخر',
        'counterparty' => 'الطرف الآخر',
        'requesting_department' => 'الإدارة الطالبة',
        'expected_days' => 'المدة المتوقعة (أيام عمل)',
        'rejection_reason' => 'سبب الرفض',
        'requires_client_approval' => 'يتطلب موافقة العميل',
        'stage' => 'المرحلة',
        'renewal_date' => 'موعد التجديد',
        'renewal_responsible_id' => 'المسؤول عن التجديد',
        'create_renewal_obligation' => 'إنشاء التزام تجديد',
        'responsible_user_id' => 'المسؤول',
        'due_condition' => 'شرط الاستحقاق',
        'recurrence' => 'التكرار',
        'recurrence_until' => 'يتكرر حتى',

        // ── المستخدمون والأدوار والبيانات الرئيسية ────────────────────────
        'user_id' => 'المستخدم',
        'role' => 'الدور الوظيفي',
        'password' => 'كلمة المرور',
        'password_confirmation' => 'تأكيد كلمة المرور',
        'current_password' => 'كلمة المرور الحالية',
        'portal_password_confirmation' => 'تأكيد كلمة مرور البوابة',
        'token' => 'رمز الاستعادة',
        'must_change_password' => 'إلزام تغيير كلمة المرور',
        'is_active' => 'الحالة',
        'permissions' => 'الصلاحيات',
        'permissions.*' => 'الصلاحية',
        'group' => 'المجموعة',
        'key' => 'المُعرّف (بالإنجليزية)',
        'label' => 'التسمية (بالعربية)',
        'color' => 'اللون',
        'sort_order' => 'الترتيب',

        // ── إعدادات المكتب والإشعارات ─────────────────────────────────────
        'office_name' => 'اسم المكتب',
        'bank_name' => 'اسم البنك',
        'bank_iban' => 'رقم الآيبان (IBAN)',
        'email_enabled' => 'إشعارات البريد الإلكتروني',
        'sms_enabled' => 'إشعارات الرسائل النصية',
        'whatsapp_enabled' => 'إشعارات واتساب',

    ],

];
