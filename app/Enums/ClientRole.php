<?php

namespace App\Enums;

enum ClientRole: string
{
    case Plaintiff   = 'plaintiff';
    case Defendant   = 'defendant';
    case ThirdParty  = 'third_party';

    public function label(): string
    {
        return match($this) {
            self::Plaintiff  => 'مدّعٍ',
            self::Defendant  => 'مدّعى عليه',
            self::ThirdParty => 'طرف ثالث',
        };
    }

    /**
     * The party role of whoever stands against our client — the opponent named
     * on the case form. A third-party intervener faces the plaintiff.
     */
    public function opposingPartyRole(): string
    {
        return match($this) {
            self::Plaintiff  => PartyRole::Defendant->value,
            self::Defendant  => PartyRole::Plaintiff->value,
            self::ThirdParty => PartyRole::Plaintiff->value,
        };
    }
}
