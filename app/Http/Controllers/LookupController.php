<?php

namespace App\Http\Controllers;

use App\Models\Lookup;
use App\Support\Features;
use App\Support\Lookups\LookupRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin "center" for master data. Every declared lookup group (LookupRegistry)
 * is manageable here — add/edit/activate values without touching code. System
 * rows (seeded from enums) and values still referenced by records are protected
 * from deletion.
 */
class LookupController extends Controller
{
    /** Preset tone tokens the admin can pick; mirrored in lib/lookups.ts. */
    private const COLORS = ['slate', 'blue', 'emerald', 'violet', 'rose', 'amber', 'gold', 'sky', 'indigo'];

    public function index(): Response
    {
        // Build each group's rows (with usage flags), bucketed by its category.
        $byCategory = [];
        foreach (LookupRegistry::all() as $group => $meta) {
            // A group belonging to a module this office did not buy is neither
            // shown nor probed — its rows still exist (the schema is never
            // conditional), they are simply nobody's business here. The category
            // filter below then drops the empty section on its own.
            if (Features::lookupGroupDisabled($group)) {
                continue;
            }

            $lookups = Lookup::group($group)->orderBy('sort_order')->orderBy('label')->get();

            // Constrain the usage probe to this group's own keys: a bare
            // SELECT DISTINCT col is a full table scan (none of these columns is
            // indexed), and a group can now back several columns. `in_use` is
            // cosmetic — it only greys out a button; destroy() re-checks
            // authoritatively — so an indexable, bounded probe is enough.
            $used = [];
            $keys = $lookups->pluck('key')->all();
            foreach (LookupRegistry::usages($group) as [$table, $column]) {
                $used += array_flip(
                    DB::table($table)->whereIn($column, $keys)->distinct()->pluck($column)->all()
                );
            }

            $rows = $lookups
                ->map(fn (Lookup $l) => [
                    'id'         => $l->id,
                    'key'        => $l->key,
                    'label'      => $l->label,
                    'color'      => $l->color,
                    'sort_order' => $l->sort_order,
                    'is_active'  => $l->is_active,
                    'is_system'  => $l->is_system,
                    'in_use'     => isset($used[$l->key]),
                ])->all();

            $byCategory[$meta['category']][] = [
                'group'      => $group,
                'label'      => $meta['label'],
                'structural' => $meta['structural'] ?? false,
                'rows'       => $rows,
            ];
        }

        // Ordered domain sections, skipping any category with no groups.
        $categories = collect(LookupRegistry::categories())
            ->map(fn (string $label, string $cat) => [
                'category' => $cat,
                'label'    => $label,
                'groups'   => $byCategory[$cat] ?? [],
            ])
            ->filter(fn (array $c) => count($c['groups']) > 0)
            ->values()->all();

        return Inertia::render('Lookups/Index', [
            'categories' => $categories,
            'colors'     => self::COLORS,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        // index() never rendered this group, so a request naming it was hand-made.
        abort_if(Features::lookupGroupDisabled((string) $request->input('group')), 404);

        // Structural groups are labels-only: their keys are wired into app logic,
        // so a newly-added key would have no behaviour. Block additions.
        if (LookupRegistry::isStructural((string) $request->input('group'))) {
            return back()->with('error', 'هذه المجموعة مرتبطة بمنطق النظام — يمكن تعديل مسمّياتها فقط، لا إضافة قيم جديدة.');
        }

        $data = $request->validate([
            'group'      => ['required', Rule::in(LookupRegistry::groups())],
            'key'        => [
                'required', 'string', 'max:100', 'regex:/^[a-z0-9_]+$/',
                Rule::unique('lookups')->where(fn ($q) => $q->where('group', $request->input('group'))),
            ],
            'label'      => ['required', 'string', 'max:150'],
            'color'      => ['nullable', Rule::in(self::COLORS)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
        ], [
            'key.regex' => 'المُعرّف يجب أن يكون حروفاً إنجليزية صغيرة وأرقاماً وشرطات سفلية فقط.',
        ]);

        Lookup::create([
            ...$data,
            'sort_order' => $data['sort_order'] ?? 0,
            'is_active'  => true,
            'is_system'  => false,
        ]);

        return back()->with('success', 'تمت إضافة القيمة بنجاح');
    }

    public function update(Request $request, Lookup $lookup): RedirectResponse
    {
        abort_if(Features::lookupGroupDisabled($lookup->group), 404);

        // `key`, `group`, and `is_system` are immutable — only presentation and
        // availability change, so stored records never break.
        $data = $request->validate([
            'label'      => ['required', 'string', 'max:150'],
            'color'      => ['nullable', Rule::in(self::COLORS)],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
            'is_active'  => ['required', 'boolean'],
        ]);

        $lookup->update([
            'label'      => $data['label'],
            'color'      => $data['color'] ?? null,
            'sort_order' => $data['sort_order'] ?? 0,
            'is_active'  => $data['is_active'],
        ]);

        return back()->with('success', 'تم حفظ التعديلات');
    }

    public function destroy(Lookup $lookup): RedirectResponse
    {
        abort_if(Features::lookupGroupDisabled($lookup->group), 404);

        if ($lookup->is_system) {
            return back()->with('error', 'لا يمكن حذف قيمة نظامية — يمكن تعطيلها بدلاً من ذلك.');
        }

        // A group can back several columns; the value is undeletable if ANY of
        // them still references it.
        foreach (LookupRegistry::usages($lookup->group) as [$table, $column]) {
            if (DB::table($table)->where($column, $lookup->key)->exists()) {
                return back()->with('error', 'القيمة مستخدمة في سجلات قائمة — عطّلها بدلاً من حذفها.');
            }
        }

        $lookup->delete();

        return back()->with('success', 'تم حذف القيمة');
    }
}
