package api

import (
	"fmt"
	"slices"
	"time"
)

// validTeam reports whether team is nil (no team) or one of the game's teams.
func validTeam(g *game, team *int) bool {
	return team == nil || (*team >= 0 && *team < len(g.Teams))
}

// insertBuzz adds a buzz to a list kept in order of buzz time, fastest first.
// A player who is already in the list keeps their first buzz.
func insertBuzz(list []buzzed, buzz buzzed) []buzzed {
	for _, existing := range list {
		if buzz.ID != "" && existing.ID == buzz.ID {
			return list
		}
	}
	// Buzzes with the same time stay in the order they arrived
	index := len(list)
	for index > 0 && list[index-1].Time > buzz.Time {
		index--
	}
	return slices.Insert(list, index, buzz)
}

func ClearBuzzers(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}
	room.Game.Buzzed = []buzzed{}
	message, err := NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	message, err = NewSendClearBuzzers()
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	s.writeRoom(room.Game.Room, room)
	return GameError{}
}

func RegisterBuzzer(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}
	player, ok := room.Game.RegisteredPlayers[event.ID]
	if !ok {
		return GameError{code: PLAYER_NOT_FOUND}
	}
	if !validTeam(room.Game, event.Team) {
		return GameError{code: BUZZER_REGISTER_ERROR, message: "team does not exist"}
	}
	player.Team = event.Team
	player.Start = time.Now()
	message, err := NewSendPing(event.ID)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	client.send <- message
	message, err = NewSendRegistered(event.ID)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	client.send <- message
	message, err = NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	s.writeRoom(room.Game.Room, room)

	room.ensureMu()
	room.mu.RLock()
	clientPlayer, ok := room.registeredClients[event.ID]
	room.mu.RUnlock()
	if !ok {
		return GameError{code: PLAYER_NOT_FOUND}
	}
	// Set up recurring ping loop to get player latency
	go clientPlayer.pingInterval()
	s.writeRoom(room.Game.Room, room)
	return GameError{}
}

func RegisterBuzzerScreen(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}

	if event.HostPassword != room.HostPassword {
		return GameError{code: UNAUTHENTICATED, message: "Unauthorized"}
	}
	message, err := NewSendRegisteredBuzzerScreen()
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	client.send <- message

	message, err = NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	client.send <- message
	return GameError{}
}

func BuzzerScreenBuzz(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}
	if event.HostPassword != room.HostPassword {
		return GameError{code: UNAUTHENTICATED, message: "Unauthorized"}
	}
	if event.Team == nil || !validTeam(room.Game, event.Team) {
		return GameError{code: PARSE_ERROR, message: "team does not exist"}
	}

	// Accept only the first buzz per team (host buzzers). If a player from that team
	// or a host buzz for that team already exists in this round, ignore
	alreadyBuzzedForTeam := false
	for _, bz := range room.Game.Buzzed {
		if bz.Team != nil && event.Team != nil && *bz.Team == *event.Team {
			alreadyBuzzedForTeam = true
			break
		}
		if bz.ID != "" {
			player, ok := room.Game.RegisteredPlayers[bz.ID]
			if ok && player.Team != nil && event.Team != nil && *player.Team == *event.Team {
				alreadyBuzzedForTeam = true
				break
			}
		}
	}
	if !alreadyBuzzedForTeam {
		room.Game.Buzzed = append(room.Game.Buzzed, buzzed{
			Time: time.Now().UTC().UnixMilli(),
			Team: event.Team,
		})
	}
	message, err := NewSendBuzzed()
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	message, err = NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	s.writeRoom(event.Room, room)
	return GameError{}
}

func Buzz(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}
	player, ok := room.Game.RegisteredPlayers[event.ID]
	if !ok {
		return GameError{code: PLAYER_NOT_FOUND}
	}
	latency := time.Millisecond * time.Duration(player.Latency)
	latencyTime := time.Now().UTC().Add(-latency).UnixMilli()
	room.Game.Buzzed = insertBuzz(room.Game.Buzzed, buzzed{
		ID:   event.ID,
		Time: latencyTime,
	})
	message, err := NewSendBuzzed()
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	client.send <- message
	message, err = NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.broadcast <- message
	s.writeRoom(event.Room, room)
	return GameError{}
}

func RegisterSpectator(client *Client, event *Event) GameError {
	s := store
	room, storeError := s.getRoom(client, event.Room)
	if storeError.code != "" {
		return storeError
	}
	delete(room.Game.RegisteredPlayers, event.ID)
	message, err := NewSendData(room.Game)
	if err != nil {
		return GameError{code: SERVER_ERROR, message: fmt.Sprint(err)}
	}
	room.Hub.register <- client
	room.Hub.broadcast <- message
	return GameError{}
}
