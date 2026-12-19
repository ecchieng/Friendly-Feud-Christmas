package api

import "testing"

func buzzIDs(list []buzzed) []string {
	ids := make([]string, len(list))
	for i, b := range list {
		ids[i] = b.ID
	}
	return ids
}

func TestInsertBuzzKeepsEveryoneInTimeOrder(t *testing.T) {
	var list []buzzed
	// Buzzes arrive out of order because each is adjusted for that player's network delay
	for _, b := range []buzzed{{ID: "b", Time: 200}, {ID: "a", Time: 100}, {ID: "d", Time: 400}, {ID: "c", Time: 300}} {
		list = insertBuzz(list, b)
	}
	got := buzzIDs(list)
	want := []string{"a", "b", "c", "d"}
	if len(got) != len(want) {
		t.Fatalf("expected %v, got %v", want, got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("expected %v, got %v", want, got)
		}
	}
}

func TestInsertBuzzIgnoresRepeatBuzzAndKeepsTies(t *testing.T) {
	list := insertBuzz(nil, buzzed{ID: "a", Time: 100})
	list = insertBuzz(list, buzzed{ID: "b", Time: 100})
	list = insertBuzz(list, buzzed{ID: "a", Time: 50})
	got := buzzIDs(list)
	if len(got) != 2 || got[0] != "a" || got[1] != "b" || list[0].Time != 100 {
		t.Fatalf("expected first buzz of a then b, got %v", list)
	}
}
